<?php
error_reporting(E_ALL);
// Disable error display in production – log to file instead
ini_set('display_errors', 0);
// Enable error logging to a dedicated file outside the web root
ini_set('log_errors', 1);
ini_set('error_log', __DIR__.'/../logs/php_errors.log');

require __DIR__.'/../app/bootstrap.php';
use App\Core\Response;
use App\Core\Auth;
use App\Core\Database;
use App\Core\Logger; // custom logger
use App\Services\OrderService;

// Generate a unique request ID for tracing (UUID4 style)
if (function_exists('random_bytes')) {
    $requestId = bin2hex(random_bytes(8));
} else {
    $requestId = uniqid();
}
$_SERVER['REQUEST_ID'] = $requestId;
Logger::info('Incoming request', ['request_id' => $requestId, 'method' => $_SERVER['REQUEST_METHOD'], 'action' => $_GET['action'] ?? '']);

// Security headers
header('Content-Security-Policy: default-src "self"; img-src "self" data:; style-src "self" "unsafe-inline"; font-src "self"; script-src "self" "unsafe-inline"');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: strict-origin-when-cross-origin');

// CORS headers
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-CSRF-Token');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
if($_SERVER['REQUEST_METHOD']==='OPTIONS'){ http_response_code(204); exit; }

$action=$_GET['action'] ?? '';
$method   =$_SERVER['REQUEST_METHOD'];
$input    =json_decode(file_get_contents('php://input'),true) ?: $_POST;

/*
 * Helpers
 */
function curUser(Database $db): ?array {
    if(!Auth::check()) return null;
    $u=Auth::user();
    $role=$db->one("SELECT name FROM roles WHERE id=?",[$u['role_id']]);
    $roleKey=strtolower(trim($role['name']??'User'));
    $map=['administrator'=>'admin','manager'=>'manager','cashier'=>'cashier','kitchen'=>'kitchen','driver'=>'driver'];
    $roleKey=$map[$roleKey] ?? $roleKey;
    return ['id'=>$u['id'],'name'=>$u['name'],'email'=>$u['email'],'role'=>$roleKey];
}
function requireRole(?array $user, array $roles): void {
    if(!$user){ Response::json(['error'=>'Unauthorized. Please log in.'],401); }
    if(!in_array($user['role'],$roles,true)){ Response::json(['error'=>'Forbidden for your role'],403); }
}
function currentCustomer(Database $db): ?array {
    return $_SESSION['customer'] ?? null;
}
// Active (in-progress) delivery workload per driver
function driverWorkloads(Database $db, int $branch): array {
    $rows=$db->all(
        "SELECT driver_id, COUNT(*) cnt FROM delivery_orders
         WHERE (SELECT branch_id FROM orders WHERE id=delivery_orders.order_id) = ?
           AND driver_id IS NOT NULL AND status NOT IN ('delivered','failed')
         GROUP BY driver_id",[$branch]);
    $map=[];
    foreach($rows as $r) $map[(int)$r['driver_id']]=(int)$r['cnt'];
    return $map;
}
// Pick the available driver with the lowest active workload (auto-routing).
// Optionally exclude a driver (used during reassignment) and read the driver's
// current delivery record so reassignment doesn't re-pick the same one.
function pickDriver(Database $db, int $branch, bool $yieldBusy=true, array $exclude=[]): ?array {
    $drivers=$db->all("SELECT * FROM delivery_drivers WHERE branch_id=?",[$branch]);
    if(!$drivers) return null;
    $workloads=driverWorkloads($db,$branch);
    $best=null; $bestLoad=-1;
    foreach($drivers as $d){
        if(in_array((int)$d['id'],$exclude,true)) continue;
        if($yieldBusy && $d['status']==='busy') continue; // busy = currently out on an order
        if($d['status']==='offline') continue;
        $load=$workloads[(int)$d['id']]??0;
        if($best===null || $load<$bestLoad){
            $best=$d; $bestLoad=$load;
        }
    }
    return $best;
}

try {
switch($action){

/* ============ AUTH ============ */
case 'auth':
    if($_SERVER['REQUEST_METHOD'] !== 'POST') Response::json(['error' => 'POST required'], 405);
    $email = trim($input['email'] ?? '');
    $pass  = $input['password'] ?? '';
    if($email === '' || $pass === '') Response::json(['error' => 'Email and password required'], 422);
    // Fetch user record
    $u = $db->one("SELECT * FROM users WHERE email = ? AND is_active = 1 LIMIT 1", [$email]);
    if(!$u){
        Logger::warning('Auth failed - user not found', ['email' => $email]);
        Response::json(['error' => 'Invalid credentials'], 401);
    }
    $hash = $u['password_hash'] ?? null;
    if(!$hash || !password_verify($pass, $hash)){
        Logger::warning('Auth failed - bad password', ['email' => $email]);
        Response::json(['error' => 'Invalid credentials'], 401);
    }
    // Successful login – store minimal session data
    $_SESSION['user'] = $u;
    Response::json(['user' => curUser($db)]);
    break;

case 'me':
    $u=curUser($db);
    if(!$u) Response::json(['error'=>'Not authenticated'],401);
    Response::json(['user'=>$u]);

case 'logout':
    Auth::logout();
    Response::json(['success'=>true]);
/* ============ MENU ============ */
case 'menu':
    $branch=(int)($_GET['branch_id']??1);
    $cats=$db->all("SELECT * FROM menu_categories WHERE branch_id=? ORDER BY sort_order,name",[$branch]);
    foreach($cats as &$c) $c['items']=$db->all("SELECT id,name,description,price,image,is_active FROM menu_items WHERE category_id=? ORDER BY name",[$c['id']]);
    unset($c);
    Response::json(['branch_id'=>$branch,'categories'=>$cats]);

case 'menu_admin':
    // Admin/manager view that also returns inactive (soft-deleted) items.
    requireRole(curUser($db),['admin','manager']);
    $branch=(int)($_GET['branch_id']??1);
    $cats=$db->all("SELECT * FROM menu_categories WHERE branch_id=? AND is_active=1 ORDER BY sort_order,name",[$branch]);
    foreach($cats as &$c){
        $c['items']=$db->all("SELECT id,name,description,price,image,is_active FROM menu_items WHERE category_id=? ORDER BY is_active DESC,name",[$c['id']]);
    }
    Response::json(['branch_id'=>$branch,'categories'=>$cats]);

case 'menu_add_category':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin','manager']);
    $branch=(int)($input['branch_id']??1);
    $name=trim($input['name']??'');
    if($name==='') Response::json(['error'=>'Category name required'],422);
    $id=$db->insert("INSERT INTO menu_categories(branch_id,name,sort_order,is_active) VALUES(?,?,?,1)",[$branch,$name,(int)($input['sort_order']??0)]);
    Response::json(['success'=>true,'id'=>$id]);

case 'menu_update_category':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin','manager']);
    $id=(int)($input['id']??0);
    if(!$id) Response::json(['error'=>'Category id required'],422);
    $name=trim($input['name']??'');
    if($name==='') Response::json(['error'=>'Category name required'],422);
    $sort_order=(int)($input['sort_order']??0);
    $is_active=isset($input['is_active']) ? (int)$input['is_active'] : 1;
    $db->execute("UPDATE menu_categories SET name=?, sort_order=?, is_active=? WHERE id=?",[$name,$sort_order,$is_active,$id]);
    Response::json(['success'=>true]);

case 'menu_delete_category':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin','manager']);
    $id=(int)($input['id']??0);
    if(!$id) Response::json(['error'=>'Category id required'],422);
    $cat=$db->one("SELECT id,name FROM menu_categories WHERE id=?",[$id]);
    if(!$cat) Response::json(['error'=>'Category not found'],404);
    // Never destroy sales history: categories that appear in orders can only be hidden.
    $used=$db->one("SELECT COUNT(*) AS c FROM order_items oi JOIN menu_items mi ON mi.id=oi.menu_item_id WHERE mi.category_id=?",[$id]);
    if((int)($used['c']??0)>0){
        Response::json(['error'=>'This category contains items used in existing orders and cannot be permanently deleted. Hide it from the menu instead.'],409);
    }
    $db->execute("DELETE FROM menu_items WHERE category_id=?",[$id]);
    $db->execute("DELETE FROM menu_categories WHERE id=?",[$id]);
    Response::json(['success'=>true]);

case 'menu_toggle_category':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin','manager']);
    $id=(int)($input['id']??0);
    if(!$id) Response::json(['error'=>'Category id required'],422);
    $cat=$db->one("SELECT is_active FROM menu_categories WHERE id=?",[$id]);
    if(!$cat) Response::json(['error'=>'Category not found'],404);
    $new= ((int)$cat['is_active'])===1?0:1;
    $db->execute("UPDATE menu_categories SET is_active=? WHERE id=?",[$new,$id]);
    Response::json(['success'=>true,'is_active'=>$new]);

case 'menu_add_item':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin','manager']);
    $branch=(int)($input['branch_id']??1);
    $cat=(int)($input['category_id']??0);
    $name=trim($input['name']??'');
    $price=(float)($input['price']??0);
    if(!$cat || $name==='') Response::json(['error'=>'Category and name required'],422);

    $image='';
    if(!empty($_FILES['image']['tmp_name']) && $_FILES['image']['error']===UPLOAD_ERR_OK){
        $allowed=['image/jpeg','image/png','image/gif','image/webp','image/avif'];
        $finfo=new \finfo(FILEINFO_MIME_TYPE);
        $mime=$finfo->file($_FILES['image']['tmp_name']);
        if(!in_array($mime,$allowed,true)){
            Response::json(['error'=>'Invalid image type. Allowed: JPG, PNG, GIF, WEBP, AVIF'],422);
        }
        if($_FILES['image']['size']>5*1024*1024){
            Response::json(['error'=>'Image must be under 5 MB'],422);
        }
        $ext=['image/jpeg'=>'jpg','image/png'=>'png','image/gif'=>'gif','image/webp'=>'webp','image/avif'=>'avif'];
        $uploadDir=__DIR__.'/uploads/menu';
        if(!is_dir($uploadDir)) mkdir($uploadDir,0755,true);
        $filename=bin2hex(random_bytes(16)).'.'.$ext[$mime];
        if(move_uploaded_file($_FILES['image']['tmp_name'],$uploadDir.'/'.$filename)){
            $image='uploads/menu/'.$filename;
        }else{
            Response::json(['error'=>'Failed to save uploaded image'],500);
        }
    }elseif(!empty($input['image'])){
        $image=trim($input['image']);
    }

    $id=$db->insert("INSERT INTO menu_items(branch_id,category_id,name,description,price,image,is_active) VALUES(?,?,?,?,?,?,1)",
        [$branch,$cat,$name,$input['description']??null,$price,$image]);
    Response::json(['success'=>true,'id'=>$id]);

case 'menu_update_item':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin','manager']);
    $id=(int)($input['id']??0);
    if(!$id) Response::json(['error'=>'Item id required'],422);
    $existing=$db->one("SELECT * FROM menu_items WHERE id=?",[$id]);
    if(!$existing) Response::json(['error'=>'Item not found'],404);
    $cat=isset($input['category_id']) ? (int)$input['category_id'] : null;
    $name=isset($input['name']) ? trim($input['name']) : null;
    $price=isset($input['price']) ? (float)$input['price'] : null;
    $is_active=isset($input['is_active']) ? (int)$input['is_active'] : null;

    $fields=[]; $params=[];
    if($cat!==null){ $fields[]='category_id=?'; $params[]=$cat; }
    if($name!==null && $name!==''){ $fields[]='name=?'; $params[]=$name; }
    if($price!==null){ $fields[]='price=?'; $params[]=$price; }
    if(array_key_exists('description',$input)){ $fields[]='description=?'; $params[]=$input['description']; }

    if(!empty($_FILES['image']['tmp_name']) && $_FILES['image']['error']===UPLOAD_ERR_OK){
        $allowed=['image/jpeg','image/png','image/gif','image/webp','image/avif'];
        $finfo=new \finfo(FILEINFO_MIME_TYPE);
        $mime=$finfo->file($_FILES['image']['tmp_name']);
        if(!in_array($mime,$allowed,true)){
            Response::json(['error'=>'Invalid image type. Allowed: JPG, PNG, GIF, WEBP, AVIF'],422);
        }
        if($_FILES['image']['size']>5*1024*1024){
            Response::json(['error'=>'Image must be under 5 MB'],422);
        }
        $ext=['image/jpeg'=>'jpg','image/png'=>'png','image/gif'=>'gif','image/webp'=>'webp','image/avif'=>'avif'];
        $uploadDir=__DIR__.'/uploads/menu';
        if(!is_dir($uploadDir)) mkdir($uploadDir,0755,true);
        $filename=bin2hex(random_bytes(16)).'.'.$ext[$mime];
        if(move_uploaded_file($_FILES['image']['tmp_name'],$uploadDir.'/'.$filename)){
            $fields[]='image=?'; $params[]='uploads/menu/'.$filename;
        }else{
            Response::json(['error'=>'Failed to save uploaded image'],500);
        }
    }elseif(array_key_exists('image',$input)){
        $fields[]='image=?'; $params[]=trim($input['image']??'');
    }
    if($is_active!==null){ $fields[]='is_active=?'; $params[]=$is_active; }
    if(empty($fields)) Response::json(['error'=>'No fields to update'],422);
    $params[]=$id;
    $sql='UPDATE menu_items SET '.implode(', ',$fields).' WHERE id=?';
    $db->execute($sql,$params);
    Response::json(['success'=>true]);

case 'menu_delete_item':
case 'menu_hard_delete_item':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin','manager']);
    $id=(int)($input['id']??0);
    if(!$id) Response::json(['error'=>'Item id required'],422);
    $item=$db->one("SELECT id,name,image FROM menu_items WHERE id=?",[$id]);
    if(!$item) Response::json(['error'=>'Item not found'],404);
    // Hard delete means the row is gone for good. Keep order/receipt history intact.
    $used=$db->one("SELECT COUNT(*) AS c FROM order_items WHERE menu_item_id=?",[$id]);
    if((int)($used['c']??0)>0){
        Response::json(['error'=>'This item appears in existing orders and cannot be permanently deleted. Hide it from the menu instead.'],409);
    }
    if($item['image'] && file_exists(__DIR__.'/'.$item['image'])){
        @unlink(__DIR__.'/'.$item['image']);
    }
    $db->execute("DELETE FROM menu_items WHERE id=?",[$id]);
    Response::json(['success'=>true]);

case 'menu_toggle_item':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin','manager']);
    $id=(int)($input['id']??0);
    if(!$id) Response::json(['error'=>'Item id required'],422);
    $item=$db->one("SELECT is_active FROM menu_items WHERE id=?",[$id]);
    if(!$item) Response::json(['error'=>'Item not found'],404);
    $new=((int)$item['is_active'])===1?0:1;
    $db->execute("UPDATE menu_items SET is_active=? WHERE id=?",[$new,$id]);
    Response::json(['success'=>true,'is_active'=>$new]);

case 'branches':
    Response::json($db->all("SELECT * FROM branches ORDER BY name"));

case 'upload_image':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin','manager','cashier']);
    if(empty($_FILES['image']) && empty($_FILES['file'])) Response::json(['error'=>'No image uploaded'],422);
    $file = $_FILES['image'] ?? $_FILES['file'];
    if($file['error'] !== UPLOAD_ERR_OK) Response::json(['error'=>'Upload failed'],422);
    $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    $allowed = ['jpg','jpeg','png','gif','webp','avif'];
    if(!in_array($ext,$allowed,true)) Response::json(['error'=>'Invalid image type'],422);
    $dir = __DIR__.'/uploads';
    if(!is_dir($dir)) @mkdir($dir,0755,true);
    $name = 'menu_'.uniqid().'.'.$ext;
    $target = $dir.'/'.$name;
    if(!move_uploaded_file($file['tmp_name'],$target)) Response::json(['error'=>'Failed to save image'],500);
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS']!=='off') ? 'https' : 'http';
    $url = $scheme.'://'.($_SERVER['HTTP_HOST']??'localhost').dirname($_SERVER['SCRIPT_NAME']).'/uploads/'.$name;
    Response::json(['success'=>true,'url'=>$url,'path'=>$url]);
case 'app_info':
    // LAN-reachable address so QR codes work when scanned from phones on the same network.
    $lan = 'localhost';
    // The OS picks the interface used for the default route (the network the phone can reach).
    $sock = @stream_socket_client('udp://8.8.8.8:53', $errno, $errstr, 3);
    if ($sock) {
        $raw = stream_socket_get_name($sock, false);
        fclose($sock);
        $ip = explode(':', $raw ?? '')[0] ?? '';
        if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)
            && strpos($ip, '127.') !== 0 && strpos($ip, '169.254.') !== 0) {
            $lan = $ip;
        }
    }
    if ($lan === 'localhost') {
        $candidates = [];
        if (!empty($_SERVER['SERVER_ADDR']) && !in_array($_SERVER['SERVER_ADDR'], ['127.0.0.1','::1'], true)) {
            $candidates[] = $_SERVER['SERVER_ADDR'];
        }
        foreach (gethostbynamel(gethostname()) ?: [] as $ip) {
            if (!in_array($ip, $candidates, true)) $candidates[] = $ip;
        }
        foreach ($candidates as $ip) {
            if (strpos($ip ?: '', '127.') === 0 || strpos($ip ?: '', '169.254.') === 0) continue;
            if ($ip && filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) { $lan = $ip; break; }
        }
    }
    $base = $config['app']['base_path'].'/';
    // Prefer the configured public URL so QR codes point at the address the
    // company gave us, not at whatever host the server happens to see.
    // Config::baseUrl() already carries the subfolder, so appending $base
    // again would double it.
    $menuUrl = $config['app']['url'] !== ''
        ? App\Core\Config::baseUrl().'/menu'
        : 'http://'.$lan.$base.'menu';
    Response::json([
        'lan_ip' => $lan,
        'menu_url' => $menuUrl,
        'base_path' => $base,
    ]);

/* ============ CLIENT SIGN-UP (customer-facing, no auth) ============ */
case 'register_client':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    $name=trim($input['name']??''); $phone=trim($input['phone']??'');
    $email=trim($input['email']??''); $address=trim($input['address']??'');
    $password=(string)($input['password']??'');
    if($name==='') Response::json(['error'=>'Name is required'],422);
    if($phone==='') Response::json(['error'=>'Phone is required'],422);
    $hashed = $password!=='' ? password_hash($password, PASSWORD_DEFAULT) : null;
    $cid=$db->one("SELECT id,name,phone,email,password_hash FROM customers WHERE phone=? LIMIT 1",[$phone]);
    if($cid){
        // If a password is provided and account has none yet, set it
        if($hashed && $cid['password_hash']===null){
            $db->execute("UPDATE customers SET name=?, email=COALESCE(?,email), password_hash=? WHERE id=?",
                [$name,$email!==''?$email:null,$hashed,$cid['id']]);
        } else {
            $db->execute("UPDATE customers SET name=?, email=COALESCE(?,email) WHERE id=?",
                [$name,$email!==''?$email:null,$cid['id']]);
        }
    } else {
        $db->insert("INSERT INTO customers(name,phone,email,password_hash) VALUES(?,?,?,?)",
            [$name,$phone,$email!==''?$email:null,$hashed]);
        $cid=$db->one("SELECT id,name,phone,email,password_hash FROM customers WHERE phone=? LIMIT 1",[$phone]);
    }
    $customer=$cid; unset($customer['password_hash']);
    if($address!==''){
        $db->insert("INSERT INTO customer_addresses(customer_id,address) VALUES(?,?)",[$customer['id'],$address]);
    }
    // Auto-login the new customer
    $_SESSION['customer']=['id'=>$cid['id'],'name'=>$cid['name'],'phone'=>$cid['phone'],'email'=>$cid['email']];
    Response::json(['success'=>true,'customer'=>$_SESSION['customer']]);

case 'client_login':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    $login=trim($input['login']??''); $password=(string)($input['password']??'');
    if($login==='' || $password==='') Response::json(['error'=>'Phone and password required'],422);
    $cid=$db->one("SELECT * FROM customers WHERE phone=? OR email=? LIMIT 1",[$login,$login]);
    if(!$cid || $cid['password_hash']===null || !password_verify($password,$cid['password_hash'])){
        Response::json(['error'=>'Invalid phone/email or password'],401);
    }
    $_SESSION['customer']=['id'=>$cid['id'],'name'=>$cid['name'],'phone'=>$cid['phone'],'email'=>$cid['email']];
    Response::json(['success'=>true,'customer'=>$_SESSION['customer']]);

case 'client_logout':
    unset($_SESSION['customer']);
    Response::json(['success'=>true]);

case 'client_me':
    if(empty($_SESSION['customer'])) Response::json(['error'=>'Not logged in'],401);
    Response::json(['success'=>true,'customer'=>$_SESSION['customer']]);

/* ============ PUBLIC MENU (customer-facing, no auth) ============ */
case 'public_menu':
    $branch=(int)($_GET['branch_id']??1);
    $business=$db->one("SELECT * FROM businesses ORDER BY id LIMIT 1") ?: [];
    $branchInfo=$db->one("SELECT * FROM branches WHERE id=?",[$branch]) ?: [];
    $cats=$db->all("SELECT * FROM menu_categories WHERE branch_id=? AND is_active=1 ORDER BY sort_order,name",[$branch]);
    foreach($cats as &$c){
        // Only show items that are not hidden; hidden items are soft-disabled by staff.
        $c['items']=$db->all("SELECT id,name,description,price,image,is_active FROM menu_items WHERE category_id=? AND is_active=1 ORDER BY name",[$c['id']]);
        foreach($c['items'] as &$it){ $it['available']=(int)$it['is_active']===1; unset($it['is_active']); }
        unset($it);
    }
    unset($c);
    Response::json(['business'=>$business,'branch'=>$branchInfo,'categories'=>$cats]);

case 'verify':
    $type=trim($_GET['type']??'');
    $no=trim($_GET['no']??'');
    if($type==='' || $no==='') Response::json(['error'=>'type and no required'],422);
    if($type==='order'){
        $o=$db->one("SELECT o.*,c.name customer_name,c.phone customer_phone,b.currency
                     FROM orders o LEFT JOIN customers c ON c.id=o.customer_id LEFT JOIN branches b ON b.id=o.branch_id
                     WHERE o.order_no=? LIMIT 1",[$no]);
        if(!$o) Response::json(['error'=>'Order not found'],404);
        $o['delivery_status']=$db->one("SELECT status FROM delivery_orders WHERE order_id=? LIMIT 1",[$o['id']])['status']??null;
        $o['kitchen_status']=$db->one("SELECT status FROM kitchen_orders WHERE order_id=? LIMIT 1",[$o['id']])['status']??null;
        $o['items']=$db->all("SELECT mi.name,oi.quantity,oi.unit_price FROM order_items oi JOIN menu_items mi ON mi.id=oi.menu_item_id WHERE oi.order_id=?",[$o['id']]);
        $o['payment']=$db->one("SELECT gateway,reference,amount,currency,status,paid_at,metadata FROM payments WHERE order_id=? ORDER BY id DESC LIMIT 1",[$o['id']]);
        Response::json(['type'=>'order','record'=>$o]);
    }
    if($type==='reservation'){
        $r=$db->one("SELECT rs.*,r.room_no,rt.name room_type,c.name customer_name,c.phone customer_phone
                     FROM reservations rs
                     LEFT JOIN rooms r ON r.id=rs.room_id
                     LEFT JOIN room_types rt ON rt.id=r.room_type_id
                     LEFT JOIN customers c ON c.id=rs.customer_id
                     WHERE rs.reservation_no=? LIMIT 1",[$no]);
        if(!$r) Response::json(['error'=>'Reservation not found'],404);
        $r['payment']=$db->one("SELECT gateway,reference,amount,currency,status FROM payments WHERE reservation_id=? ORDER BY id DESC LIMIT 1",[$r['id']]);
        Response::json(['type'=>'reservation','record'=>$r]);
    }
    Response::json(['error'=>'Invalid type'],400);

/* ============ HOTEL ============ */
case 'rooms':
    Response::json($db->all("SELECT r.*,rt.name type_name,rt.price FROM rooms r JOIN room_types rt ON rt.id=r.room_type_id WHERE r.branch_id=? ORDER BY r.room_no",[(int)($_GET['branch_id']??1)]));

case 'add_room':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin']);
    $branch=(int)($input['branch_id']??1);
    $type=(int)($input['room_type_id']??0);
    $roomNo=trim($input['room_no']??'');
    if(!$type || $roomNo==='') Response::json(['error'=>'Type and Room No required'],422);
    $id=$db->insert("INSERT INTO rooms(branch_id,room_type_id,room_no,status) VALUES(?,?,?,'available')",
        [$branch,$type,$roomNo]);
    Response::json(['success'=>true,'id'=>$id]);

case 'room_types':
    Response::json($db->all("SELECT * FROM room_types WHERE branch_id=? ORDER BY name",[(int)($_GET['branch_id']??1)]));

case 'reservations':
    Response::json($db->all(
        "SELECT rs.*, r.room_no, rt.name room_type, c.name customer_name, c.phone customer_phone
         FROM reservations rs
         LEFT JOIN rooms r ON r.id=rs.room_id
         LEFT JOIN room_types rt ON rt.id=r.room_type_id
         LEFT JOIN customers c ON c.id=rs.customer_id
         WHERE rs.branch_id=? ORDER BY rs.check_in DESC",[(int)($_GET['branch_id']??1)]));

case 'reserve':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    $branch=(int)($input['branch_id']??1);
    $name=trim($input['customer_name']??''); $phone=trim($input['phone']??'');
    if($name==='') Response::json(['error'=>'Customer name required'],422);
    $cid=$db->one("SELECT id FROM customers WHERE phone=? LIMIT 1",[$phone]);
    $newCustomer=false;
    if(!$cid){
        $db->insert("INSERT INTO customers(name,phone) VALUES(?,?)",[$name,$phone]);
        $cid=$db->one("SELECT id FROM customers WHERE phone=? LIMIT 1",[$phone]);
        $newCustomer=true;
    }
    $cid=$cid['id'];
    $email=trim($input['email']??'');
    if($email!=='') $db->execute("UPDATE customers SET email=? WHERE id=? AND (email IS NULL OR email='')",[$email,$cid]);

    $no='RSV-'.date('YmdHis').'-'.random_int(100,999);
    $status=($input['status']??'pending');
    $rs=(int)($input['room_id']??0);
    $currency=$input['currency']??'ETB';
    $total=(float)($input['total']??0);

    // Calculate the stay amount when the client didn't send it (room price × nights).
    $checkIn=$input['check_in']??null; $checkOut=$input['check_out']??null;
    if($total<=0 && $rs){
        $roomPrice=$db->one("SELECT rt.price FROM rooms r JOIN room_types rt ON rt.id=r.room_type_id WHERE r.id=?",[$rs])['price']??null;
        if($roomPrice!==null){
            $nights=1;
            if($checkIn && $checkOut){
                $n=floor((strtotime((string)$checkOut)-strtotime((string)$checkIn))/86400);
                if($n>0) $nights=$n;
            }
            $total=round((float)$roomPrice*$nights,2);
        }
    }

    if($rs){
        $room=$db->one("SELECT status FROM rooms WHERE id=?",[$rs]);
        if($room && $room['status']!=='available'){
            Response::json(['error'=>'Selected room is not available'],409);
        }
    }
    $gateway=trim($input['payment']??'cash');
    $isOnline=!in_array($gateway,['cash','pay_at_hotel'],true);
    // Refuse online bookings outright when the gateway is not usable, instead
    // of creating a booking that can never be paid for.
    if($isOnline && !\App\Services\PaymentService::onlinePaymentsReady()){
        Response::json(['error'=>'Online payments are not available right now. Please pay at the property.'],503);
    }

    // Idempotent retries: if the guest retries payment while their previous
    // (still pending) reservation was never confirmed, reuse that reservation
    // instead of creating a duplicate booking. Only done for online gateways.
    $reuse=null;
    if($isOnline && $cid && $rs){
        $reuse=$db->one(
            "SELECT id,reservation_no FROM reservations
             WHERE customer_id=? AND room_id=? AND branch_id=? AND status='pending'
               AND COALESCE(check_in,'')=COALESCE(?,'') AND COALESCE(check_out,'')=COALESCE(?,'')
             ORDER BY id DESC LIMIT 1",
            [$cid,$rs,$branch,$checkIn,$checkOut]);
    }
    if($reuse){
        $id=(int)$reuse['id'];
        $no=(string)$reuse['reservation_no'];
    } else {
        $id=$db->insert(
            "INSERT INTO reservations(reservation_no,branch_id,room_id,customer_id,check_in,check_out,adults,children,status,total,notes)
             VALUES(?,?,?,?,?,?,?,?,?,?,?)",
            [$no,$branch,$rs?:null,$cid,$checkIn,$checkOut,(int)($input['adults']??1),(int)($input['children']??0),$status,$total,$input['notes']??null]);
    }
    if(in_array($status,['confirmed','checked_in'],true) && $rs){
        $db->execute("UPDATE rooms SET status='occupied' WHERE id=?",[$rs]);
    }
    if($gateway==='cash' || $gateway==='pay_at_hotel'){
        // Pay at the hotel — nothing to charge online, treat as paid on the spot.
        $pRef=$no;
        $db->execute(
            "INSERT INTO payments(reservation_id,gateway,reference,amount,currency,status,metadata,paid_at) VALUES(?,?,?,?,?,?,?,?)",
            [$id,$gateway,$pRef,$total,$currency,'paid',json_encode(['reservation_no'=>$no,'auto'=>true]),date('Y-m-d H:i:s')]);
        Response::json([
            'success'=>true,
            'id'=>$id,
            'reservation_no'=>$no,
            'tracking'=>$no,
            'payment'=>['success'=>true,'status'=>'paid','reference'=>$pRef],
            'payment_status'=>'paid',
        ],201);
    }

    // Online gateway (Chapa / Telebirr) — create a hosted transaction, keep the reservation pending.
    $wallet=trim($input['wallet']??$input['payment_method']??'');
    $paymentResult=['success'=>false,'status'=>'error','message'=>'Unsupported gateway'];
    try {
        $g=\App\Services\PaymentService::gateway($gateway);
        // Browser URLs are used when supplied; otherwise the server derives
        // them from APP_URL so a domain change needs no code edit.
        $charge=\App\Services\PaymentService::resolveUrls([
            'reservation_id'=>$id,
            'reservation_no'=>$no,
            'gateway'=>$gateway,
            'wallet'=>$wallet,
            'amount'=>$total,
            'currency'=>$currency,
            'customer'=>['name'=>$name,'phone'=>$phone,'email'=>$email ?: null],
        ]);
        $paymentResult=$g->initiate($charge);
    } catch(\Throwable $e){
        Logger::error('Payment initialisation failed', ['reservation'=>$no,'gateway'=>$gateway,'error'=>$e->getMessage()]);
        $paymentResult=['success'=>false,'status'=>'error','message'=>$e->getMessage()];
    }

    if(!$paymentResult['success']){
        // Payment never started — undo the pending reservation so retries don't pile up.
        $db->execute("DELETE FROM reservations WHERE id=?",[$id]);
        if($newCustomer){
            $db->execute("DELETE FROM customers WHERE id=? AND NOT EXISTS (SELECT 1 FROM reservations WHERE customer_id=?) AND NOT EXISTS (SELECT 1 FROM orders WHERE customer_id=?) AND NOT EXISTS (SELECT 1 FROM customer_addresses WHERE customer_id=?)",
                [$cid,$cid,$cid,$cid]);
        }
        Logger::warning('Reservation rolled back — payment not initialised', ['reservation'=>$no,'message'=>$paymentResult['message'] ?? '']);
        Response::json(['success'=>false,'error'=>$paymentResult['message'] ?? 'Payment could not be started','payment'=>$paymentResult],402);
    }

    $pRef=$paymentResult['reference']??('PEND-'.bin2hex(random_bytes(5)));
    $pStatus='pending';
    $db->execute("INSERT INTO payments(reservation_id,gateway,reference,amount,currency,status,metadata,paid_at) VALUES(?,?,?,?,?,?,?,?)",
       [$id,$gateway,$pRef,$total,$currency,$pStatus,json_encode(array_merge($paymentResult,['reservation_no'=>$no,'wallet'=>$wallet])),null]);

    Response::json([
        'success'=>true,
        'id'=>$id,
        'reservation_no'=>$no,
        'tracking'=>$no,
        'payment'=>$paymentResult,
        'payment_status'=>$pStatus,
    ],201);

case 'reservation_status':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin','manager']);
    $id=(int)$input['id']; $status=$input['status'];
    if(!in_array($status,['pending','confirmed','checked_in','checked_out','cancelled'],true)){
        Response::json(['error'=>'Invalid reservation status'],400);
    }
    $rs=$db->one("SELECT room_id FROM reservations WHERE id=?",[$id]);
    if(!$rs) Response::json(['error'=>'Reservation not found'],404);
    $db->execute("UPDATE reservations SET status=? WHERE id=?",[$status,$id]);
    if($rs['room_id']){
        if(in_array($status,['confirmed','checked_in'],true)){
            $db->execute("UPDATE rooms SET status='occupied' WHERE id=? AND status IN ('available','cleaning')",[$rs['room_id']]);
        } elseif(in_array($status,['checked_out','cancelled'],true)){
            $db->execute("UPDATE rooms SET status='available' WHERE id=? AND status IN ('occupied','cleaning')",[$rs['room_id']]);
        }
    }
    Response::json(['success'=>true]);

case 'room_status':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin','manager']);
    $id=(int)$input['id']; $status=$input['status'];
    if(!in_array($status,['available','occupied','cleaning','maintenance'],true)){
        Response::json(['error'=>'Invalid room status'],400);
    }
    $room=$db->one("SELECT id FROM rooms WHERE id=?",[$id]);
    if(!$room) Response::json(['error'=>'Room not found'],404);
    $db->execute("UPDATE rooms SET status=? WHERE id=?",[$status,$id]);
    Response::json(['success'=>true]);

/* ============ CUSTOMER STATUS TRACKING (no auth) ============ */
case 'customer_status':
    // Prefer the logged-in customer; otherwise fall back to the provided phone (for quick lookups)
    $phone=trim($input['phone']??$_GET['phone']??'');
    $cidId=currentCustomer($db)['id'] ?? null;
    if(!$cidId){
        if($phone==='') Response::json(['error'=>'Phone required or login required'],422);
        $c=$db->one("SELECT id FROM customers WHERE phone=? LIMIT 1",[$phone]);
        if(!$c) Response::json(['success'=>true,'customer'=>null,'orders'=>[],'reservations'=>[]]);
        $cidId=$c['id'];
    }
    $cid=$cidId;
    $orders=$db->all(
        "SELECT o.id,o.order_no,o.order_type,o.status,o.total,o.created_at,
                (SELECT do.status FROM delivery_orders do WHERE do.order_id=o.id LIMIT 1) delivery_status,
                (SELECT ko.status FROM kitchen_orders ko WHERE ko.order_id=o.id LIMIT 1) kitchen_status
         FROM orders o WHERE o.customer_id=? ORDER BY o.id DESC",[$cid]);
    $reservations=$db->all(
        "SELECT rs.id,rs.reservation_no,rs.check_in,rs.check_out,rs.status,rs.total,
                r.room_no,rt.name room_type
         FROM reservations rs
         LEFT JOIN rooms r ON r.id=rs.room_id
         LEFT JOIN room_types rt ON rt.id=r.room_type_id
         WHERE rs.customer_id=? ORDER BY rs.id DESC",[$cid]);
    $payments=$db->all(
        "SELECT p.gateway,p.reference,p.amount,p.status,p.currency,p.created_at,o.order_no,rs.reservation_no
         FROM payments p
         LEFT JOIN orders o ON o.id=p.order_id
         LEFT JOIN reservations rs ON rs.id=p.reservation_id
         WHERE p.order_id IN (SELECT id FROM orders WHERE customer_id=?)
            OR p.reservation_id IN (SELECT id FROM reservations WHERE customer_id=?)
         ORDER BY p.id DESC",[$cidId,$cidId]);
    Response::json(['success'=>true,'customer'=>$cidId,'orders'=>$orders,'reservations'=>$reservations,'payments'=>$payments]);

/* ============ ORDER / KITCHEN ============ */
case 'kitchen':
    $rows=$db->all("SELECT ko.*,o.created_at,o.order_no,o.order_type,o.table_id,o.notes,t.name table_name FROM kitchen_orders ko JOIN orders o ON o.id=ko.order_id LEFT JOIN dining_tables t ON t.id=o.table_id WHERE ko.status NOT IN ('served') ORDER BY ko.id DESC");
    foreach($rows as &$k){
        $k['items']=$db->all("SELECT mi.name,oi.quantity FROM order_items oi JOIN menu_items mi ON mi.id=oi.menu_item_id WHERE oi.order_id=?",[$k['order_id']]);
    }
    Response::json($rows);

case 'orders':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json($db->all("SELECT o.*,c.name customer_name FROM orders o LEFT JOIN customers c ON c.id=o.customer_id ORDER BY o.id DESC LIMIT 100"));
    $oUser=curUser($db); requireRole($oUser,['admin','manager','cashier','kitchen','driver']);
    // Expect optional 'gateway' in input for payment method (default cash)
    $gateway = $input['gateway'] ?? 'cash';
    // Online payments are held as pending_payment until the provider verifies;
    // only cash orders are fulfilled (kitchen/delivery) immediately.
    $id = OrderService::create($db,$input, $gateway!=='cash');
    // Initiate payment immediately if not cash
    $paymentResult = ['success'=>true,'status'=>'paid','reference'=>null];
    if($gateway !== 'cash'){
        try {
            $g = \App\Services\PaymentService::gateway($gateway);
            $paymentResult = $g->initiate([
                'order_id' => $id,
                'gateway' => $gateway,
                'amount' => $input['total'] ?? 0,
                'currency' => $input['currency'] ?? 'ETB',
                'customer' => [
                    'name' => $input['customer_name'] ?? null,
                    'phone' => $input['phone'] ?? null,
                    'email' => $input['email'] ?? null,
                ],
            ]);
        } catch (\Throwable $e) {
            $paymentResult = ['success'=>false,'status'=>'error','message'=>$e->getMessage()];
        }
    }
    // Store payment record
    $pRef = $paymentResult['reference'] ?? ('PEND-'.bin2hex(random_bytes(5)));
    $pStatus = $paymentResult['status'] === 'paid' ? 'paid' : 'pending';
    $db->execute("INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at) VALUES(?,?,?,?,?,?,?,?)",
        [$id,$gateway,$pRef,$input['total'] ?? 0,$input['currency'] ?? 'ETB',$pStatus,json_encode($paymentResult), $pStatus==='paid'?date('Y-m-d H:i:s'):null]);
    if($pStatus==='paid') $db->execute("UPDATE orders SET payment_status='paid' WHERE id=?",[$id]);
    Response::json(['success'=>true,'order_id'=>$id,'payment'=>$paymentResult,'payment_status'=>$pStatus],201);

case 'order_status':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    $status=$input['status']; $db->execute("UPDATE orders SET status=? WHERE id=?",[$status,(int)$input['order_id']]);
    $map=['preparing'=>'preparing','ready'=>'ready','served'=>'served'];
    if(isset($map[$status])) $db->execute("UPDATE kitchen_orders SET status=? WHERE order_id=?",[$map[$status],(int)$input['order_id']]);
    Response::json(['success'=>true]);

case 'order_items':
    $db_=[];
    foreach($db->all("SELECT oi.menu_item_id,oi.quantity,oi.unit_price,oi.total,mi.name FROM order_items oi JOIN menu_items mi ON mi.id=oi.menu_item_id WHERE oi.order_id=?",[(int)($_GET['order_id']??0)]) as $r) $db_[]=$r;
    Response::json($db_);

case 'public_order':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    // Open endpoint for public voice — no login required.
    $branch=(int)($input['branch_id']??1);
    $orderType=in_array($input['order_type']??'delivery',['dine_in','delivery','takeaway','room_service','club'],true)?$input['order_type']:'delivery';
    $name=trim($input['customer_name']??''); $phone=trim($input['phone']??'');
    $email=trim($input['email']??'');
    // Personal details are only needed when we actually have to reach the guest (delivery).
    if($orderType==='delivery' && ($name==='' || $phone==='')) Response::json(['error'=>'Name and phone are required for delivery'],422);
    $cid=null;
    if($name!=='' || $phone!==''){
        $cid=$db->one("SELECT id FROM customers WHERE phone=? LIMIT 1",[$phone]);
        if(!$cid){ $db->insert("INSERT INTO customers(name,phone) VALUES(?,?)",[$name,$phone]); $cid=$db->one("SELECT id FROM customers WHERE phone=? LIMIT 1",[$phone]); }
        $cid=$cid['id'];
        if($email!=='') $db->execute("UPDATE customers SET email=? WHERE id=? AND (email IS NULL OR email='')",[$email,$cid]);
    }

    $address=trim($input['address']??'');
    $aid=null;
    if($address!=='' && $cid) $aid=$db->insert("INSERT INTO customer_addresses(customer_id,address) VALUES(?,?)",[$cid,$address]);

$total=(float)($input['total']??0);
    $subtotal=(float)($input['subtotal']??$total);
    $deliveryFee=(float)($input['delivery_fee']??0);
    $no='ORD-'.date('YmdHis').'-'.random_int(10,99);

    // Dine-in: capture the table/seat the guest picked. Match a known table
    // so the kitchen/POS board can display its name; otherwise it falls back
    // into the order notes so staff still see it.
    $table=trim((string)($input['table']??''));
    $tableId=null;
    $notes=trim((string)($input['notes']??''));
    if($orderType==='dine_in' && $table!==''){
        $tbl=$db->one("SELECT id FROM dining_tables WHERE branch_id=? AND LOWER(name)=LOWER(?) LIMIT 1",[$branch,$table]);
        if($tbl){
            $tableId=(int)$tbl['id'];
            $db->execute("UPDATE dining_tables SET status='occupied' WHERE id=? AND status IN ('available','reserved')",[$tableId]);
        } else {
            $notes=ltrim("Table: {$table}\n","\n").($notes!==''?"\n{$notes}":'');
        }
    }

    $gateway=trim((string)($input['payment']??'cash'));
    // Online gateways (Chapa, Telebirr, ...) are only verified by the backend
    // after the customer pays on the provider's page. Such orders start as
    // 'pending_payment' and are NOT sent to the kitchen / delivery team until
    // the transaction is verified paid. Cash/pay-at-hotel fulfil immediately.
    $online=!in_array($gateway,['cash','pay_at_hotel'],true);
    // Never create an order that can never be paid for.
    if($online && !\App\Services\PaymentService::onlinePaymentsReady()){
        Response::json(['error'=>'Online payments are not available right now. Please pay on delivery or at the counter.'],503);
    }
    $notesVal=$notes!==''?$notes:null;
    $oid=$db->insert("INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,delivery_fee,total,notes) VALUES(?,?,?,?,?,?,?,?,?,?)",
        [$no,$branch,$cid,$tableId,$orderType,$online?'pending_payment':'confirmed',$subtotal,$orderType==='delivery'?$deliveryFee:0,$total,$notesVal]);

    // Accept both field-name conventions:
    //   Old frontend: { id, qty, price }
    //   New frontend: { menu_item_id, quantity, price }
    $cartItems = isset($input['items']) && is_array($input['items']) ? $input['items']
               : (isset($input['cart'])  && is_array($input['cart'])  ? $input['cart']  : []);
    foreach($cartItems as $it){
        $menuItemId = (int)($it['menu_item_id'] ?? $it['id'] ?? 0);
        $quantity   = (float)($it['quantity'] ?? $it['qty'] ?? 1);
        $unitPrice  = (float)($it['price'] ?? $it['unit_price'] ?? 0);
        if($menuItemId <= 0) continue; // skip malformed entries
        $db->insert("INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES(?,?,?,?,?)",
            [$oid,$menuItemId,$quantity,$unitPrice,$quantity*$unitPrice]);
    }

    if(!$online){
        // Cash/pay-at-hotel: notify the kitchen so the order reaches staff,
        // and set up the dispatch record for the delivery board.
        $db->execute("INSERT INTO kitchen_orders(order_id,status) VALUES(?,?)",[$oid,'new']);
        if($orderType==='delivery'){
            $driver=pickDriver($db,$branch);
            $did=$db->insert("INSERT INTO delivery_orders(order_id,address_id,status,driver_id,assigned_at) VALUES(?,?,?,?,?)",
                [$oid,$aid,$driver?'assigned':'pending',$driver['id']??null,$driver?date('Y-m-d H:i:s'):null]);
            if($driver) $db->execute("UPDATE delivery_drivers SET status='busy' WHERE id=?",[$driver['id']]);
        }
    }

    // Record the payment against this order immediately.
    $paymentResult=['success'=>true,'status'=>'paid','reference'=>$no];
    if($online){
        try {
            $g=\App\Services\PaymentService::gateway($gateway);
            // Browser URLs are used when supplied; otherwise the server derives
            // them from APP_URL so a domain change needs no code edit.
            $paymentResult=$g->initiate(\App\Services\PaymentService::resolveUrls([
                'order_id'=>$oid,
                'gateway'=>$gateway,
                'wallet'=>trim((string)($input['wallet']??'')),
                'amount'=>$total,
                'currency'=>$input['currency']??$config['chapa']['currency'],
                'customer'=>['name'=>$name,'phone'=>$phone,'email'=>$email],
            ]));
        } catch(\Throwable $e){
            $paymentResult=['success'=>false,'status'=>'error','message'=>$e->getMessage()];
        }
    }
    if($online && !$paymentResult['success']){
        // Payment never started — cancel the held order so it never pops up in
        // the kitchen / dispatch boards as a phantom pending order.
        $db->execute("UPDATE orders SET status='cancelled' WHERE id=? AND status='pending_payment'",[$oid]);
        $errorMsg = $paymentResult['message'] ?? 'Payment could not be started';
        Logger::error('Order rolled back — payment not initialised', [
            'order_id'=>$oid,
            'order_no'=>$no,
            'error'=>$errorMsg,
            'payment_result'=>$paymentResult
        ]);
        Response::json(['success'=>false,'error'=>$errorMsg,'payment'=>$paymentResult],402);
    }
    $pRef=$paymentResult['reference']??('PEND-'.bin2hex(random_bytes(5)));
    $pStatus=$paymentResult['status']==='paid'?'paid':'pending';
    $deliveryMeta=null;
    if($online && $orderType==='delivery'){
        // Remember where to send the order once payment is verified.
        $deliveryMeta=['pending_delivery'=>['address_id'=>$aid,'zone_id'=>trim((string)($input['zone_id']??''))]];
    }
    $db->execute("INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at) VALUES(?,?,?,?,?,?,?,?)",
       [$oid,$gateway,$pRef,$total,$input['currency']??$config['chapa']['currency'],$pStatus,json_encode(array_merge(is_array($paymentResult)?$paymentResult:[],$deliveryMeta?:[])),$pStatus==='paid'?date('Y-m-d H:i:s'):null]);
    if($pStatus==='paid') $db->execute("UPDATE orders SET payment_status='paid' WHERE id=?",[$oid]);

    // A delivery QR is only generated once this order's payment is actually
    // paid — cash records as paid immediately, Chapa only after backend
    // verification (see finalizeOnlinePayment).
    $deliveryToken=($pStatus==='paid' && $orderType==='delivery') ? \App\Services\DeliveryQrService::issueTokenIfPaid($db,$oid) : null;

    $resp=['success'=>true,'order_id'=>$oid,'order_no'=>$no,'tracking'=>$no,'order_type'=>$orderType,'payment'=>$paymentResult,'payment_status'=>$pStatus];
    if($online){
        $resp['pending_payment']=true;
        $resp['requires_verification']=true;
    }
    if($deliveryToken!==null) $resp['delivery_token']=$deliveryToken;
    Response::json($resp);

/* ============ PAYMENTS ============ */
case 'payment':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    $gatewayName=trim($input['gateway']??'cash');
    if(\App\Services\PaymentService::isOnlineGateway($gatewayName) && !\App\Services\PaymentService::onlinePaymentsReady()){
        Response::json(['error'=>'Online payments are not available right now. Please pay in cash.'],503);
    }
    $gateway=\App\Services\PaymentService::gateway($gatewayName);
    $result=$gateway->initiate(\App\Services\PaymentService::resolveUrls($input));
    $ref=$result['reference']??('PEND-'.bin2hex(random_bytes(5)));
    $status=$result['status']==='paid'?'paid':'pending';
    $payOrderId=(int)($input['order_id']??0);
    $db->execute("INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at) VALUES(?,?,?,?,?,?,?,?)",
       [$input['order_id']??null,$gatewayName,$ref,$input['amount'],$input['currency']??$config['chapa']['currency'],$status,json_encode($result),$status==='paid'?date('Y-m-d H:i:s'):null]);
    if($payOrderId && $status==='paid'){
        $db->execute("UPDATE orders SET payment_status='paid', status=IF(status IN ('new','confirmed'),'paid',status) WHERE id=?",[$payOrderId]);
    }
    Response::json($result);

case 'order_mark_paid':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    $staff=curUser($db);
    requireRole($staff,['admin','manager','cashier']);
    $orderId=(int)($input['order_id']??0);
    if(!$orderId && trim($input['order_no']??'')!==''){
        $found=$db->one("SELECT id FROM orders WHERE order_no=?",[trim($input['order_no'])]);
        $orderId=(int)($found['id']??0);
    }
    if(!$orderId) Response::json(['error'=>'Order id or order number required'],422);
    $order=$db->one("SELECT o.*, b.currency FROM orders o LEFT JOIN branches b ON b.id=o.branch_id WHERE o.id=?",[$orderId]);
    if(!$order) Response::json(['error'=>'Order not found'],404);
    if($order['status']==='cancelled') Response::json(['error'=>'Cancelled orders cannot be marked as paid'],409);

    $already=$db->one("SELECT gateway,reference,amount,currency,status,paid_at,metadata FROM payments WHERE order_id=? AND status='paid' ORDER BY id DESC LIMIT 1",[$orderId]);
    if($already || $order['payment_status']==='paid'){
        Response::json([
            'success'=>true,
            'already_paid'=>true,
            'order_id'=>$orderId,
            'order_no'=>$order['order_no'],
            'order_status'=>$order['status'],
            'payment_status'=>'paid',
            'payment'=>$already,
        ]);
    }

    $gateway=strtolower(trim($input['gateway']??'cash'));
    if(!in_array($gateway,['cash','card','bank','telebirr','chapa'],true)) $gateway='cash';
    $amount=isset($input['amount']) ? (float)$input['amount'] : (float)$order['total'];
    if($amount<=0) Response::json(['error'=>'Payment amount must be greater than zero'],422);

    $reference='PAY-'.date('YmdHis').'-'.strtoupper(bin2hex(random_bytes(3)));
    $metadata=[
        'source'=>'staff_scan',
        'method'=>$gateway,
        'marked_by'=>['id'=>$staff['id'],'name'=>$staff['name'],'email'=>$staff['email']],
        'order_no'=>$order['order_no'],
    ];

    $db->begin();
    try {
        $db->execute("INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at) VALUES(?,?,?,?,?,'paid',?,NOW())",
            [$orderId,$gateway,$reference,$amount,$order['currency']??'ETB',json_encode($metadata)]);
        $db->execute("UPDATE orders SET payment_status='paid', status=IF(status IN ('new','confirmed'),'paid',status) WHERE id=?",[$orderId]);
        $db->commit();
    } catch(\Throwable $e){
        $db->rollback();
        throw $e;
    }

    $payment=$db->one("SELECT gateway,reference,amount,currency,status,paid_at,metadata FROM payments WHERE reference=?",[$reference]);
    $fresh=$db->one("SELECT status,payment_status FROM orders WHERE id=?",[$orderId]);
    Response::json([
        'success'=>true,
        'already_paid'=>false,
        'order_id'=>$orderId,
        'order_no'=>$order['order_no'],
        'order_status'=>$fresh['status']??$order['status'],
        'payment_status'=>'paid',
        'payment'=>$payment,
    ]);

case 'payments':
    Response::json($db->all("SELECT p.*,o.order_no FROM payments p LEFT JOIN orders o ON o.id=p.order_id ORDER BY p.id DESC LIMIT 200"));

/* ============ CHAPA VERIFICATION / CALLBACK ============ */
case 'payment_verify':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    $reference=trim($input['reference']??'');
    $reservationNo=trim($input['reservation_no']??'');
    $orderNo=trim($input['order_no']??'');
    $pay=null;
    
    // Log the verification attempt
    Logger::info('Payment verification attempt', [
        'reference' => $reference ? substr($reference, 0, 20) . '...' : 'none',
        'order_no' => $orderNo,
        'reservation_no' => $reservationNo
    ]);
    
    // Priority 1: Look up by transaction reference (tx_ref / chapa_reference)
    if($reference!==''){
        $pay=$db->one("SELECT * FROM payments WHERE reference=? LIMIT 1",[$reference]);
        if($pay) Logger::info('Payment found by reference', ['reference' => $reference, 'payment_id' => $pay['id']]);
    }
    
    // Priority 2: If not found by reference and orderNo provided, look up by order
    if(!$pay && $orderNo!==''){
        $pay=$db->one("SELECT p.* FROM payments p JOIN orders o ON o.id=p.order_id WHERE o.order_no=? ORDER BY p.id DESC LIMIT 1",[$orderNo]);
        if($pay) Logger::info('Payment found by order number', ['order_no' => $orderNo, 'payment_id' => $pay['id']]);
    }
    
    // Priority 3: If not found by reference and reservationNo provided, look up by reservation
    if(!$pay && $reservationNo!==''){
        $pay=$db->one("SELECT p.* FROM payments p JOIN reservations rs ON rs.id=p.reservation_id WHERE rs.reservation_no=? ORDER BY p.id DESC LIMIT 1",[$reservationNo]);
        if($pay) Logger::info('Payment found by reservation number', ['reservation_no' => $reservationNo, 'payment_id' => $pay['id']]);
    }
    
    // Fallback: If reference provided but not found directly, search metadata
    // (providers hand the merchant reference back under different field names).
    if(!$pay && $reference!==''){
        foreach($db->all("SELECT * FROM payments WHERE gateway<>'cash' ORDER BY id DESC LIMIT 200") as $r){
            $m=json_decode($r['metadata']?:'[]',true);
            if(($m['merchant_reference']??'')===$reference
                || ($m['chapa_reference']??'')===$reference
                || ($m['provider_reference']??'')===$reference){
                $pay=$r;
                Logger::info('Payment found in metadata', ['reference' => $reference, 'payment_id' => $pay['id']]);
                break;
            }
        }
    }
    
    if(!$pay) {
        Logger::warning('Payment verification failed — payment not found', [
            'reference'=>$reference,
            'order_no'=>$orderNo,
            'reservation_no'=>$reservationNo,
            'searched_by' => $reference ? 'reference' : ($orderNo ? 'order_no' : 'reservation_no')
        ]);
        Response::json(['error'=>'Payment not found','details'=>['searched_by'=>$reference?'reference':($orderNo?'order_no':'reservation_no'),'value'=>$reference?:$orderNo?:$reservationNo]],404);
    }

    $out=finalizeOnlinePayment($db,$pay);
    
    // Append order details so the frontend can display a full receipt
    if (($pay['order_id']??null) && ($out['success']??false)) {
        $orderInfo = $db->one("SELECT order_no, total, subtotal, tax, discount, customer_id, order_type FROM orders WHERE id=?", [$pay['order_id']]);
        if ($orderInfo) {
            $out['order_details'] = $orderInfo;
            $items = [];
            foreach($db->all("SELECT oi.quantity, mi.name, oi.total FROM order_items oi JOIN menu_items mi ON mi.id=oi.menu_item_id WHERE oi.order_id=?", [$pay['order_id']]) as $r) {
                $items[] = $r;
            }
            $out['order_details']['items'] = $items;
        }
    }

    Response::json($out);

case 'chapa_callback':
    // Server-side endpoint Chapa calls after payment (webhook POST or browser
    // redirect). It is only a signal — the transaction is re-verified with
    // Chapa before anything is marked paid, so a forged call cannot settle a
    // booking. URL comes from Config (APP_URL / CHAPA_CALLBACK_URL), so it
    // keeps working after a domain change with no code edit.
    $payload=json_decode(file_get_contents('php://input'),true) ?: $_POST ?: $_GET;
    $status=trim((string)($payload['status']??$payload['event']??''));
    $merchant=trim((string)($payload['merchant_reference']??$payload['tx_ref']??''));
    $chapaRef=trim((string)($payload['chapa_reference']??$payload['ref_id']??''));
    if($merchant==='' && $chapaRef==='') Response::json(['success'=>false,'error'=>'missing reference'],200);

    $pay=null;
    if($chapaRef!=='') $pay=$db->one("SELECT * FROM payments WHERE reference=? LIMIT 1",[$chapaRef]);
    if(!$pay && $merchant!==''){
        $pay=$db->one("SELECT * FROM payments WHERE reference=? LIMIT 1",[$merchant]);
        if(!$pay){
            foreach($db->all("SELECT * FROM payments WHERE gateway='chapa' ORDER BY id DESC LIMIT 200") as $r){
                $m=json_decode($r['metadata']?:'[]',true);
                if(($m['merchant_reference']??'')===$merchant || ($m['chapa_reference']??'')===$merchant){
                    $pay=$r; break;
                }
            }
        }
    }
    if(!$pay){
        // Unknown/duplicate event — ack so Chapa stops retrying this webhook.
        Logger::warning('Chapa callback for unknown payment', ['merchant_reference'=>$merchant,'chapa_reference'=>$chapaRef,'status'=>$status]);
        Response::json(['success'=>false,'error'=>'Payment not found'],200);
    }
    $out=finalizeOnlinePayment($db,$pay);
    Response::json($out,200);

/* ============ DELIVERY ============ */
case 'delivery_drivers':
    requireRole(curUser($db),['admin','manager','driver']);
    $branch=(int)($_GET['branch_id']??1);
    $workloads=driverWorkloads($db,$branch);
    $rows=$db->all("SELECT dd.*, u.name account_name, u.email account_email
                    FROM delivery_drivers dd LEFT JOIN users u ON u.id=dd.user_id
                    WHERE dd.branch_id=? ORDER BY dd.name",[$branch]);
    foreach($rows as &$d){ $d['workload']=$workloads[(int)$d['id']]??0; }
    Response::json($rows);

case 'delivery':
        // Existing delivery endpoint
        // (no change)

    requireRole(curUser($db),['admin','manager','driver']);
    $branch=(int)($_GET['branch_id']??1);
    $rows=$db->all(
        "SELECT do.id delivery_id, do.status delivery_status, do.driver_id, do.assigned_at, do.delivered_at,
                o.order_no,o.order_type,o.total,o.notes,o.created_at order_time,
                c.name customer_name, c.phone customer_phone,
                ca.address, ca.latitude, ca.longitude,
                dz.name zone_name,
                dd.name driver_name, dd.phone driver_phone, dd.map_url driver_map_url
         FROM delivery_orders do
         JOIN orders o ON o.id=do.order_id
         LEFT JOIN customers c ON c.id=o.customer_id
         LEFT JOIN customer_addresses ca ON ca.id=do.address_id
         LEFT JOIN delivery_zones dz ON dz.id=do.zone_id
         LEFT JOIN delivery_drivers dd ON dd.id=do.driver_id
         WHERE o.branch_id=? ORDER BY do.id DESC",[$branch]);
    Response::json($rows);

case 'delivery_assign':
            // Existing assign logic
            // (no change)

    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin','manager']);
    $delivery_id=(int)$input['delivery_id']; $driver_id=(int)$input['driver_id'];

    // Before reassigning, free the previous driver (set them available again)
    $old=$db->one("SELECT driver_id FROM delivery_orders WHERE id=?",[$delivery_id]);
    if($old && $old['driver_id'] && $old['driver_id']!=$driver_id){
        $remaining=$db->one(
            "SELECT COUNT(*) cnt FROM delivery_orders WHERE driver_id=? AND status NOT IN ('delivered','failed') AND id<>?",
            [$old['driver_id'],$delivery_id]);
        if(!$remaining || (int)$remaining['cnt']===0){
            $db->execute("UPDATE delivery_drivers SET status='available' WHERE id=? AND status='busy'",[$old['driver_id']]);
        }
    }
    $db->execute("UPDATE delivery_orders SET driver_id=?,status='assigned',assigned_at=NOW() WHERE id=?",[$driver_id,$delivery_id]);
    $db->execute("UPDATE delivery_drivers SET status='busy' WHERE id=?",[$driver_id]);
    Response::json(['success'=>true]);

case 'delivery_autoassign':
    // Auto-assign a delivery using the lowest-workload available driver.
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin','manager']);
    $delivery_id=(int)$input['delivery_id'];
    $branch=(int)($input['branch_id']??1);
    $do=$db->one("SELECT id,driver_id FROM delivery_orders WHERE id=?",[$delivery_id]);
    if(!$do) Response::json(['error'=>'Delivery not found'],404);
    $driver=pickDriver($db,$branch,true,$do['driver_id']?[(int)$do['driver_id']]:[]);
    if(!$driver) Response::json(['error'=>'No available driver to auto-assign'],422);
    // Reassign: free the previous driver before moving the delivery to the new one
    if($do['driver_id'] && (int)$do['driver_id']!==(int)$driver['id']){
        $remaining=$db->one(
            "SELECT COUNT(*) cnt FROM delivery_orders WHERE driver_id=? AND status NOT IN ('delivered','failed') AND id<>?",
            [$do['driver_id'],$delivery_id]);
        if(!$remaining || (int)$remaining['cnt']===0){
            $db->execute("UPDATE delivery_drivers SET status='available' WHERE id=? AND status='busy'",[$do['driver_id']]);
        }
    }
    $db->execute("UPDATE delivery_orders SET driver_id=?,status='assigned',assigned_at=NOW() WHERE id=?",[$driver['id'],$delivery_id]);
    $db->execute("UPDATE delivery_drivers SET status='busy' WHERE id=?",[$driver['id']]);
    Response::json(['success'=>true,'driver_id'=>$driver['id'],'driver_name'=>$driver['name']]);

case 'driver_me':
    // The dispatch driver record linked to the logged-in staff user.
    requireRole(curUser($db),['driver']);
    $u=curUser($db);
    $d=$db->one("SELECT * FROM delivery_drivers WHERE user_id=?",[$u['id']]);
    if(!$d) Response::json(['error'=>'No dispatch driver profile linked to this account'],404);
    $workloads=driverWorkloads($db,(int)$d['branch_id']);
    $d['workload']=$workloads[(int)$d['id']]??0;
    Response::json($d);

case 'my_deliveries':
    // Deliveries assigned to the logged-in driver.
    requireRole(curUser($db),['driver']);
    $u=curUser($db);
    $d=$db->one("SELECT id branch_id FROM delivery_drivers WHERE user_id=?",[$u['id']]);
    if(!$d) Response::json(['error'=>'No dispatch driver profile linked to this account'],404);
    $rows=$db->all(
        "SELECT do.id delivery_id, do.status delivery_status, do.assigned_at, do.delivered_at,
                o.order_no,o.order_type,o.total,o.notes,o.created_at order_time,
                c.name customer_name, c.phone customer_phone,
                ca.address, ca.latitude, ca.longitude, dz.name zone_name
         FROM delivery_orders do
         JOIN orders o ON o.id=do.order_id
         LEFT JOIN customers c ON c.id=o.customer_id
         LEFT JOIN customer_addresses ca ON ca.id=do.address_id
         LEFT JOIN delivery_zones dz ON dz.id=do.zone_id
         WHERE do.driver_id=(SELECT id FROM delivery_drivers WHERE user_id=?)
         ORDER BY do.status='out_for_delivery' DESC, do.assigned_at DESC",[$u['id']]);
    Response::json($rows);

case 'driver_my_location':
    // Driver saves their current Google Maps share link so managers can see them.
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['driver']);
    $u=curUser($db);
    $map=trim($input['map_url']??'');
    if($map!=='' && !preg_match('#^https?://(maps\.|www\.google\.com/maps|goo\.gl)#i',$map)){
        Response::json(['error'=>'Please paste a valid Google Maps share link'],422);
    }
    $db->execute("UPDATE delivery_drivers SET map_url=?, updated_at=NOW() WHERE user_id=?",[$map?:null,$u['id']]);
    Response::json(['success'=>true,'map_url'=>$map]);

case 'delivery_status':
            // Existing status update logic
            // (no change)

    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin','manager','driver']);
    $status=$input['status']; $id=(int)$input['delivery_id'];
    // Normalize the simplified 'out' state to the stored 'out_for_delivery'
    if($status==='out') $status='out_for_delivery';
    $allowed=['pending','assigned','picked_up','out','out_for_delivery','delivered','failed'];
    if(!in_array($status,$allowed,true)) Response::json(['error'=>'Invalid status'],422);
    $do=$db->one("SELECT order_id,driver_id FROM delivery_orders WHERE id=?",[$id]);
    if(!$do) Response::json(['error'=>'Delivery not found'],404);
    $db->execute("UPDATE delivery_orders SET status=?, delivered_at=IF(? IN ('delivered','failed'),NOW(),delivered_at), verify_token=IF(? IN ('delivered','failed'),NULL,verify_token), verify_issued_at=IF(? IN ('delivered','failed'),NULL,verify_issued_at) WHERE id=?",[$status,$status,$status,$status,$id]);
    if(in_array($status,['delivered','failed'],true) && $do['driver_id']){
        $db->execute("UPDATE delivery_drivers SET status='available' WHERE id=?",[$do['driver_id']]);
    }
    $orderStatus=$status==='delivered' ? 'delivered' : ($status==='failed' ? 'cancelled' : ($status==='out_for_delivery' ? $status : 'confirmed'));
    $db->execute("UPDATE orders SET status=? WHERE id=?",[$orderStatus,$do['order_id']]);
    Response::json(['success'=>true]);

/* ============ USER MANAGEMENT ============ */
// ---------- QR Delivery Verification Workflow ----------
// A delivery QR holds ONLY a cryptographically random token. Reading it never
// changes anything; completing a delivery is a separate, authenticated action.

case 'delivery_verify':
    // Driver scans the QR -> backend re-validates token + assignment +
    // payment + state and returns ONLY non-sensitive delivery info.
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    $u=curUser($db);
    requireRole($u,['admin','manager','cashier','driver']);
    $res=\App\Services\DeliveryQrService::verifyForUser($db,trim($input['token']??''),(int)$u['id'],(string)$u['role']);
    if(!isset($res['delivery'])) Response::json(['error'=>$res['error']],400);
    Response::json(['success'=>true,'delivery'=>$res['delivery']]);

case 'delivery_confirm':
    // Authenticated, assigned driver confirms the handoff. Backend atomically
    // marks delivered (recorded by whom / when) and invalidates the token.
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    $u=curUser($db);
    requireRole($u,['admin','manager','cashier','driver']);
    $res=\App\Services\DeliveryQrService::confirmForUser($db,trim($input['token']??''),(int)$u['id'],(string)$u['role']);
    if(!isset($res['delivery'])) Response::json(['error'=>$res['error']],400);
    Response::json(['success'=>true,'delivery'=>$res['delivery']]);

case 'delivery_qr':
    // Manager/staff view the customer's delivery QR. Token exists (or is now
    // issued) only for paid, in-progress deliveries.
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin','manager','driver']);
    $deliveryId=(int)($input['delivery_id']??$_GET['delivery_id']??0);
    $do=$db->one("SELECT order_id FROM delivery_orders WHERE id=?",[$deliveryId]);
    if(!$do) Response::json(['error'=>'Delivery not found'],404);
    $token=\App\Services\DeliveryQrService::issueTokenIfPaid($db,(int)$do['order_id']);
    if($token===null) Response::json(['error'=>'Payment must be verified before a delivery QR can be issued'],400);
    Response::json(['success'=>true,'token'=>$token]);

case 'payment_config':
    // Public, secret-free view of how payments are wired on this server.
    // The browser uses this to decide which methods to show and to warn the
    // customer early. The secret key, encryption key and sandbox OTP are
    // never included (see PaymentService::publicConfig()).
    Response::json(\App\Services\PaymentService::publicConfig());

case 'payment_health':
    // Admin-only environment report — "is this installation ready to take
    // money?" — so nobody has to read the logs to find out.
    requireRole(curUser($db),['admin','manager']);
    Response::json(\App\Core\ConfigStatus::report($db));

case 'list_users':
    requireRole(curUser($db),['admin']);
    $users=$db->all(
        "SELECT u.id,u.name,u.email,u.is_active,u.created_at,r.name role_name,r.id role_id,b.name branch_name
         FROM users u
         JOIN roles r ON r.id=u.role_id
         LEFT JOIN branches b ON b.id=u.branch_id
         ORDER BY u.created_at DESC");
    Response::json($users);

case 'list_roles':
    requireRole(curUser($db),['admin']);
    Response::json($db->all("SELECT * FROM roles ORDER BY name"));

case 'create_user':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin']);
    $name=trim($input['name']??''); $email=trim($input['email']??'');
    $pass=trim($input['password']??''); $roleId=(int)($input['role_id']??0);
    $branchId=(int)($input['branch_id']??1);
    if(!$name||!$email||!$pass||!$roleId) Response::json(['error'=>'Name, email, password and role are required'],422);
    if($db->one("SELECT id FROM users WHERE email=?",[$email])) Response::json(['error'=>'Email already exists'],409);
    $hash=password_hash($pass,PASSWORD_DEFAULT);
    $id=$db->insert("INSERT INTO users(branch_id,role_id,name,email,password_hash,is_active) VALUES(?,?,?,?,?,1)",
        [$branchId,$roleId,$name,$email,$hash]);
    Response::json(['success'=>true,'id'=>$id],201);

case 'update_user':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin']);
    $id=(int)$input['id'];
    $name=trim($input['name']??''); $email=trim($input['email']??'');
    $roleId=(int)($input['role_id']??0);
    $branchId=(int)($input['branch_id']??1);
    if(!$id||!$name||!$email||!$roleId) Response::json(['error'=>'Missing fields'],422);
    $dup=$db->one("SELECT id FROM users WHERE email=? AND id!=?",[$email,$id]);
    if($dup) Response::json(['error'=>'Email already taken'],409);
    $db->execute("UPDATE users SET name=?,email=?,role_id=?,branch_id=? WHERE id=?",[$name,$email,$roleId,$branchId,$id]);
    if(!empty($input['password'])){
        $hash=password_hash($input['password'],PASSWORD_DEFAULT);
        $db->execute("UPDATE users SET password_hash=? WHERE id=?",[$hash,$id]);
    }
    Response::json(['success'=>true]);

case 'toggle_user':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin']);
    $id=(int)$input['id'];
    $db->execute("UPDATE users SET is_active = IF(is_active=1,0,1) WHERE id=?",[$id]);
    Response::json(['success'=>true]);

/* ============ REPORTS ============ */
case 'report_meta':
    requireRole(curUser($db),['admin','manager']);
    Response::json([
        'branches'=>$db->all("SELECT id,name FROM branches ORDER BY name"),
        'drivers'=>$db->all("SELECT id,name FROM delivery_drivers ORDER BY name"),
        'room_types'=>$db->all("SELECT id,name FROM room_types ORDER BY name"),
        'categories'=>$db->all("SELECT idc.* FROM menu_categories idc ORDER BY name"),
    ]);

case 'report':
    requireRole(curUser($db),['admin','manager']);
    $type=$_GET['type']??'sales';
    $from=$_GET['from']??date('Y-m-d',strtotime('-7 days'));
    $to  =$_GET['to']??date('Y-m-d');
    $branch=(int)($_GET['branch_id']??1);
    $data=buildReport($db,$type,$from,$to,$branch);
    Response::json($data);

case 'report_csv':
    requireRole(curUser($db),['admin','manager']);
    $type=$_GET['type']??'sales';
    $from=$_GET['from']??date('Y-m-d',strtotime('-7 days'));
    $to  =$_GET['to']??date('Y-m-d');
    $branch=(int)($_GET['branch_id']??1);
    $data=buildReport($db,$type,$from,$to,$branch);
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="'.$type.'_'.$from.'_to_'.$to.'.csv"');
    $out=fopen('php://output','w');
    fwrite($out,"\xEF\xBB\xBF");
    fputcsv($out,$data['columns']);
    foreach($data['rows'] as $row) fputcsv($out,array_values($row));
    fclose($out);
    exit;

case 'report_pdf':
    requireRole(curUser($db),['admin','manager']);
    $type=$_GET['type']??'sales';
    $from=$_GET['from']??date('Y-m-d',strtotime('-7 days'));
    $to  =$_GET['to']??date('Y-m-d');
    $branch=(int)($_GET['branch_id']??1);
    $data=buildReport($db,$type,$from,$to,$branch);
    $branchName=$db->one("SELECT name FROM branches WHERE id=?",[$branch])['name']??'Main Branch';
    $currency=$db->one("SELECT currency FROM branches WHERE id=?",[$branch])['currency']??'ETB';
    $service=new \App\Services\ReportPdfService();
    $pdf=$service->render($data,$branchName,$from,$to,$currency);
    header('Content-Type: application/pdf');
    header('Content-Disposition: attachment; filename="'.$type.'_report_'.$from.'_to_'.$to.'.pdf"');
    header('Content-Length: '.strlen($pdf));
    echo $pdf;
    exit;

case 'report_all_pdf':
    requireRole(curUser($db),['admin','manager']);
    $from=$_GET['from']??date('Y-m-d',strtotime('-7 days'));
    $to  =$_GET['to']??date('Y-m-d');
    $branch=(int)($_GET['branch_id']??1);
    $branchName=$db->one("SELECT name FROM branches WHERE id=?",[$branch])['name']??'Main Branch';
    $currency=$db->one("SELECT currency FROM branches WHERE id=?",[$branch])['currency']??'ETB';
    $reports=[];
    foreach(['sales','orders','payments','deliveries','rooms','items','inventory','expenses','audit'] as $t){
        $r=buildReport($db,$t,$from,$to,$branch);
        $stats=$db->one("SELECT COUNT(*) total, COALESCE(SUM(total),0) revenue FROM orders WHERE branch_id=? AND created_at BETWEEN ? AND ? AND status!='cancelled'",[$branch,$from.' 00:00:00',$to.' 23:59:59']);
        $r['_charts']=reportCharts($t,$r);
        $reports[]=$r;
    }
    $service=new \App\Services\ReportPdfService();
    $pdf=$service->renderFull($reports,$branchName,$from,$to,$currency,$stats);
    header('Content-Type: application/pdf');
    header('Content-Disposition: attachment; filename="full_business_report_'.$from.'_to_'.$to.'.pdf"');
    header('Content-Length: '.strlen($pdf));
    echo $pdf;
    exit;

/* ============ DASHBOARD ============ */
// Existing cases continue above

case 'chapa_wallets':
    if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
        Response::json(['error' => 'GET required'], 405);
    }
    // Provider list when reachable, built-in list otherwise — the checkout
    // screen must never come up empty just because Chapa is slow.
    $chapaGateway=new \App\Services\ChapaGateway();
    Response::json(['success'=>true,'wallets'=>$chapaGateway->wallets()]);

case 'dashboard':
    $u=curUser($db); requireRole($u,['admin','manager','cashier','kitchen','driver']);
    $today=$db->one("SELECT COALESCE(SUM(total),0) total FROM orders WHERE DATE(created_at)=CURDATE() AND status NOT IN ('cancelled')")['total'];
    $count=$db->one("SELECT COUNT(*) c FROM orders WHERE DATE(created_at)=CURDATE()")['c'];
    $rooms=$db->one("SELECT COUNT(*) c FROM rooms")['c'];
    $delivery=$db->one("SELECT COUNT(*) c FROM delivery_orders WHERE status NOT IN ('delivered','failed')")['c'];
    $sales=$db->all("SELECT DATE(created_at) day,COALESCE(SUM(total),0) total FROM orders WHERE created_at>=DATE_SUB(CURDATE(),INTERVAL 6 DAY) AND status NOT IN ('cancelled') GROUP BY DATE(created_at) ORDER BY day");
    $pendingKitchen=$db->one("SELECT COUNT(*) c FROM kitchen_orders WHERE status NOT IN ('served')")['c'];
    $recent=$db->all("SELECT o.*,c.name customer_name,b.currency FROM orders o LEFT JOIN customers c ON c.id=o.customer_id JOIN branches b ON b.id=o.branch_id ORDER BY o.id DESC LIMIT 8");
    $currency=$db->one("SELECT currency FROM branches WHERE id=1")['currency']??'ETB';
    Response::json(['user'=>$u,'currency'=>$currency,'today_sales'=>$today,'orders_today'=>$count,'rooms'=>$rooms,'pending_delivery'=>$delivery,'pending_kitchen'=>$pendingKitchen,'sales'=>$sales,'recent'=>$recent]);

default: Response::json(['error'=>'Unknown action'],404);
}
} catch(\Throwable $e){ Response::json(['error'=>$e->getMessage()],500); }

/**
 * Idempotently fulfil a paid order: mark it confirmed, create the kitchen
 * record once and, for deliveries, the dispatch/driver assignment once. Safe
 * to call repeatedly for the same order (duplicate webhooks / return checks /
 * retries) — it never duplicates orders, kitchen work or driver assignments.
 */
function fulfillPaidOrder(Database $db, int $orderId, array $paymentMeta=[]): ?array {
    $o=$db->one("SELECT id,order_no,order_type,branch_id FROM orders WHERE id=? LIMIT 1",[$orderId]);
    if(!$o) return null;
    $db->execute("UPDATE orders SET status='confirmed', payment_status='paid' WHERE id=? AND status IN ('new','pending_payment')",[$orderId]);
    $ko=$db->one("SELECT id FROM kitchen_orders WHERE order_id=? LIMIT 1",[$orderId]);
    if(!$ko) $db->execute("INSERT INTO kitchen_orders(order_id,status) VALUES(?,?)",[$orderId,'new']);
    if(($o['order_type']??'dine_in')==='delivery'){
        $do=$db->one("SELECT id FROM delivery_orders WHERE order_id=? LIMIT 1",[$orderId]);
        if(!$do){
            $addr=$paymentMeta['pending_delivery']['address_id']??null;
            $zone=$paymentMeta['pending_delivery']['zone_id']??null;
            $addr=($addr!=='' && $addr!==null && $addr!=='0')?(int)$addr:null;
            $zone=($zone!=='' && $zone!==null && $zone!=='0')?(int)$zone:null;
            $driver=pickDriver($db,(int)$o['branch_id']);
            $db->insert("INSERT INTO delivery_orders(order_id,address_id,zone_id,status,driver_id,assigned_at) VALUES(?,?,?,?,?,?)",
                [$orderId,$addr,$zone,$driver?'assigned':'pending',$driver['id']??null,$driver?date('Y-m-d H:i:s'):null]);
            if($driver) $db->execute("UPDATE delivery_drivers SET status='busy' WHERE id=?",[(int)$driver['id']]);
        }
    }
    return $db->one("SELECT order_no,order_type,status FROM orders WHERE id=? LIMIT 1",[$orderId]);
}

/**
 * Re-verify an online transaction against the provider that took the money,
 * then apply the outcome to the reservation and/or order.
 *
 * Provider-agnostic: the gateway recorded on the payment row decides who is
 * called, so adding a second online gateway needs no change here. Only a
 * provider-verified successful transaction may confirm a booking/order or
 * issue a delivery QR. Failures are recorded without confirming anything;
 * repeated calls are idempotent.
 */
function finalizeOnlinePayment(Database $db, array $pay): array {
    $gatewayName=strtolower(trim((string)($pay['gateway']??'')));
    if(!\App\Services\PaymentService::isOnlineGateway($gatewayName)){
        return ['success'=>true,'status'=>$pay['status']??'unknown','reference'=>$pay['reference']??null,'message'=>'Not an online payment'];
    }
    $reference=$pay['reference'];
    $metadata=json_decode($pay['metadata']?:'[]',true);

    // Verify with the key the provider will recognise: its own transaction
    // id when we stored one, otherwise our tx_ref (v1 verifies by tx_ref).
    $verifyKey=$reference;
    foreach(['provider_reference','chapa_reference'] as $key){
        if(!empty($metadata[$key])){ $verifyKey=$metadata[$key]; break; }
    }

    try {
        $g=\App\Services\PaymentService::gateway($gatewayName);
        $verify=$g->verify($verifyKey);
    } catch(\Throwable $e){
        \App\Core\Logger::error('Payment verification exception', ['gateway'=>$gatewayName,'reference' => $verifyKey, 'error' => $e->getMessage()]);
        $verify=['success'=>false,'status'=>'verification_failed','message'=>$e->getMessage()];
    }
    if(!$verify['success']){
        \App\Core\Logger::warning('Payment verification failed', ['gateway'=>$gatewayName,'reference' => $verifyKey, 'status' => $verify['status'] ?? 'unknown', 'message' => $verify['message'] ?? '']);
        return ['success'=>false,'status'=>$verify['status']??'verification_failed','reference'=>$reference,'message'=>$verify['message']??'Could not verify payment'];
    }
    // Gateways normalise status to paid/failed/pending and keep the raw body.
    $st=trim((string)$verify['status']);
    $data=$verify['provider_response'] ?? [];
    $cbStatus=strtolower(trim((string)($data['data']['status'] ?? $data['status'] ?? '')));

    $paid= $st==='paid' || $cbStatus==='success' || $cbStatus==='completed' || $cbStatus==='authorized';
    $failed= $st==='failed' || $cbStatus==='failed' || $cbStatus==='cancelled' || $cbStatus==='canceled';

    if($paid){
        $db->begin();
        $db->execute("UPDATE payments SET status='paid', paid_at=NOW(), metadata=? WHERE id=?",[json_encode(array_merge($metadata,[
            'gateway_verified'=>true,'gateway_status'=>$cbStatus ?: $st,
            'chapa_verified'=>true,'chapa_status'=>$cbStatus ?: $st,
            'chapa_reference'=>$data['data']['reference'] ?? $data['data']['id'] ?? $reference,
            'chapa_amount'=>$data['data']['amount'] ?? $data['amount'] ?? null,
        ])),$pay['id']]);
        $resourceType=null; $resourceNo=null; $resourceStatus=null; $deliveryToken=null;
        if(($pay['order_id']??null)){
            $fulfilled=fulfillPaidOrder($db,(int)$pay['order_id'],$metadata);
            if($fulfilled){
                $resourceType='order';
                $resourceNo=$fulfilled['order_no']??null;
                $resourceStatus=$fulfilled['status']??'confirmed';
                // Delivery QR tokens are issued from the backend ONLY now that
                // the transaction is verified paid — never from the redirect.
                if(($fulfilled['order_type']??'')==='delivery'){
                    $deliveryToken=\App\Services\DeliveryQrService::issueTokenIfPaid($db,(int)$pay['order_id']);
                }
            }
        } elseif(($pay['reservation_id']??null)){
            $db->execute("UPDATE reservations SET status='confirmed' WHERE id=? AND status IN ('pending','confirmed')",[$pay['reservation_id']]);
            $room=$db->one("SELECT room_id FROM reservations WHERE id=?",[$pay['reservation_id']]);
            if(($room['room_id']??null)){
                $db->execute("UPDATE rooms SET status='occupied' WHERE id=? AND status='available'",[(int)$room['room_id']]);
            }
            $rs=$db->one("SELECT reservation_no,status FROM reservations WHERE id=? LIMIT 1",[$pay['reservation_id']]);
            $resourceType='reservation';
            $resourceNo=$rs['reservation_no']??null;
            $resourceStatus=$rs['status']??'confirmed';
        }
        $db->commit();
        $out=['success'=>true,'status'=>'paid','payment_status'=>'paid','reference'=>$reference,'paid'=>true];
        if($resourceType) $out['resource_type']=$resourceType;
        if($resourceNo) $out['resource_no']=$resourceNo;
        if($resourceType==='order') $out['order_no']=$resourceNo;
        if($resourceType==='reservation') $out['reservation_no']=$resourceNo;
        if($resourceStatus) $out['resource_status']=$resourceStatus;
        if($deliveryToken!==null) $out['delivery_token']=$deliveryToken;
        return $out;
    }
    // Cancelled/failed at the provider — never confirm the booking/order.
    // The reservation/order stays pending (it is never marked paid) and the
    // payment is recorded as failed so a later late-success webhook can still
    // reconcile the merchant reference to this same row.
    if($failed){
        $db->execute("UPDATE payments SET status='failed', metadata=? WHERE id=?",
            [json_encode(array_merge($metadata,['gateway_verified'=>true,'gateway_status'=>$cbStatus?:$st,'chapa_verified'=>true,'chapa_status'=>$cbStatus?:$st,'chapa_failed'=>true])),$pay['id']]);
        $resourceType=($pay['order_id']??null)?'order':(($pay['reservation_id']??null)?'reservation':null);
        return ['success'=>false,'status'=>'cancelled','payment_status'=>'failed','reference'=>$reference,'paid'=>false,
                'message'=>'Payment was cancelled or failed','resource_type'=>$resourceType];
    }
    // Still waiting on the provider.
    $resourceType=($pay['order_id']??null)?'order':(($pay['reservation_id']??null)?'reservation':null);
    $db->execute("UPDATE payments SET metadata=? WHERE id=?",[json_encode(array_merge($metadata,['gateway_status'=>$cbStatus ?: $st,'chapa_status'=>$cbStatus ?: $st])),$pay['id']]);
    return ['success'=>false,'status'=>'pending','payment_status'=>'pending','reference'=>$reference,'paid'=>false,
            'message'=>'Payment still pending','resource_type'=>$resourceType];
}

/*
 * Build an aggregated dataset for a given report type + range.
 */
function buildReport(Database $db, string $type, string $from, string $to, int $branch): array {
    $from .= ' 00:00:00'; $to .= ' 23:59:59';
    switch($type){
    case 'sales':
        $rows=$db->all(
            "SELECT DATE(created_at) date, COUNT(*) orders, COALESCE(SUM(subtotal),0) subtotal,
                    COALESCE(SUM(delivery_fee),0) delivery_fee, COALESCE(SUM(discount),0) discount,
                    COALESCE(SUM(total),0) total
             FROM orders WHERE branch_id=? AND created_at BETWEEN ? AND ? AND status!='cancelled'
             GROUP BY DATE(created_at) ORDER BY date",[$branch,$from,$to]);
        return [
          'title'=>'Sales report',
          'summary'=>['Orders'=>count($rows),'Total'=>array_sum(array_column($rows,'total'))],
          'columns'=>['Date','Orders','Subtotal','Delivery fee','Discount','Total'],
          'rows'=>$rows,
        ];
    case 'orders':
        $rows=$db->all(
            "SELECT o.order_no, o.order_type, o.status, o.total, o.created_at created,
                    c.name customer, COUNT(oi.id) items
             FROM orders o LEFT JOIN customers c ON c.id=o.customer_id
             LEFT JOIN order_items oi ON oi.order_id=o.id
             WHERE o.branch_id=? AND o.created_at BETWEEN ? AND ?
             GROUP BY o.id ORDER BY o.created_at DESC",[$branch,$from,$to]);
        $done=0; $pending=0;
        foreach($rows as $r){ if(in_array($r['status'],['served','delivered'],true)) $done++; else $pending++; }
        return [
          'title'=>'Orders report (done vs remaining)',
          'summary'=>['Total orders'=>count($rows),'Done'=>$done,'Remaining / in progress'=>$pending],
          'columns'=>['Order no','Type','Status','Items','Total','Customer','Created'],
          'rows'=>$rows,
        ];
    case 'payments':
        $rows=$db->all(
            "SELECT p.reference, p.gateway, p.status, p.amount, p.currency, p.paid_at paid, o.order_no
             FROM payments p LEFT JOIN orders o ON o.id=p.order_id
             WHERE p.created_at BETWEEN ? AND ? AND p.amount>0
             ORDER BY p.created_at DESC",[$from,$to]);
        $paid=array_sum(array_map(fn($r)=>$r['status']==='paid'?(float)$r['amount']:0,$rows));
        $pending=array_sum(array_map(fn($r)=>$r['status']==='pending'?(float)$r['amount']:0,$rows));
        $cc=$db->one("SELECT currency FROM branches WHERE id=?",[$branch]);
        $currency=$cc['currency']??'ETB';
        return [
          'title'=>'Payments report',
          'summary'=>['Transactions'=>count($rows),'Total paid ('.$currency.')'=>$paid,'Pending ('.$currency.')'=>$pending],
          'columns'=>['Reference','Gateway','Status','Amount','Currency','Paid at','Order'],
          'rows'=>$rows,
        ];
    case 'deliveries':
        $rows=$db->all(
            "SELECT o.order_no, dd.name driver, dz.name zone, do.status, do.assigned_at, do.delivered_at
             FROM delivery_orders do JOIN orders o ON o.id=do.order_id
             LEFT JOIN delivery_drivers dd ON dd.id=do.driver_id
             LEFT JOIN delivery_zones dz ON dz.id=do.zone_id
             WHERE o.branch_id=? AND o.created_at BETWEEN ? AND ?
             ORDER BY do.assigned_at DESC",[$branch,$from,$to]);
        $delivered=count(array_filter($rows,fn($r)=>$r['status']==='delivered'));
        return [
          'title'=>'Deliveries report (done vs in progress)',
          'summary'=>['Deliveries'=>count($rows),'Delivered'=>$delivered,'In progress / pending'=>count($rows)-$delivered],
          'columns'=>['Order no','Driver','Zone','Status','Assigned at','Delivered at'],
          'rows'=>$rows,
        ];
    case 'rooms':
        $types=$db->all("SELECT name, capacity, price FROM room_types WHERE branch_id=?",[$branch]);
        $totals=$db->one("SELECT COUNT(*) total, SUM(status='available') available, SUM(status='occupied') occupied, SUM(status IN ('cleaning','maintenance')) other FROM rooms WHERE branch_id=?",[$branch]);
        $occupancy=$totals['total']>0 && $totals['occupied']>0 ? round($totals['occupied']/$totals['total']*100):0;
        $rows=$db->all("SELECT room_no,rt.name type, r.status FROM rooms r JOIN room_types rt ON rt.id=r.room_type_id WHERE r.branch_id=?",[$branch]);
        return [
          'title'=>'Rooms report (availability)',
          'summary'=>['Total'=>$totals['total'],'Available'=>$totals['available'],'Occupied'=>$totals['occupied'],'Other'=>$totals['other'],'Occupancy%'=>$occupancy],
          'columns'=>['Room no','Type','Status'],
          'rows'=>$rows,
        ];
    case 'items':
        $rows=$db->all(
            "SELECT mi.name, mi.price, COALESCE(SUM(oi.quantity),0) qty_sold, COALESCE(SUM(oi.total),0) revenue
             FROM menu_items mi
             LEFT JOIN order_items oi ON oi.menu_item_id=mi.id
             LEFT JOIN orders o ON o.id=oi.order_id AND o.branch_id=? AND o.created_at BETWEEN ? AND ? AND o.status!='cancelled'
             WHERE mi.branch_id=? GROUP BY mi.id ORDER BY revenue DESC",[$branch,$from,$to,$branch]);
        return [
          'title'=>'Items report (top sellers)',
          'summary'=>['Items with sales'=>count(array_filter($rows,fn($r)=>$r['qty_sold']>0)),'Total revenue'=>array_sum(array_column($rows,'revenue'))],
          'columns'=>['Item','Unit price','Qty sold','Revenue'],
          'rows'=>$rows,
        ];
    case 'inventory':
        $rows=$db->all("SELECT p.name,p.unit,p.stock_qty,p.reorder_level,p.cost_price FROM products p WHERE p.branch_id=? ORDER BY p.name",[$branch]);
        $low=array_filter($rows,fn($r)=>$r['reorder_level']>0 && $r['stock_qty']<=$r['reorder_level']);
        return [
          'title'=>'Inventory report',
          'summary'=>['Products'=>count($rows),'Low stock'=>count($low)],
          'columns'=>['Product','Unit','Stock','Reorder level','Cost price'],
          'rows'=>$rows,
        ];
    case 'expenses':
        $rows=$db->all("SELECT category,description,amount,expense_date FROM expenses WHERE branch_id=? AND expense_date BETWEEN ? AND ? ORDER BY expense_date DESC",
            [$branch,$_GET['from'],$_GET['to']]);
        return [
          'title'=>'Expenses report',
          'summary'=>['Entries'=>count($rows),'Total'=>array_sum(array_column($rows,'amount'))],
          'columns'=>['Category','Description','Amount','Date'],
          'rows'=>$rows,
        ];
    case 'audit':
        $rows=$db->all(
            "SELECT u.name user,a.action,a.entity_type,a.entity_id,a.created_at created
             FROM audit_logs a LEFT JOIN users u ON u.id=a.user_id
             WHERE a.created_at BETWEEN ? AND ? ORDER BY a.created_at DESC",[$from,$to]);
        return [
          'title'=>'Audit log report',
          'summary'=>['Actions'=>count($rows)],
          'columns'=>['User','Action','Entity','Entity id','Created'],
          'rows'=>$rows,
        ];
    default:
        return ['title'=>'Unknown report','summary'=>[],'columns'=>[],'rows'=>[]];
    }
}

/**
 * Build chart configs for the PDF renderer, mirroring the on-screen
 * Reports & Analytics charts for each report type.
 * Returns an array of chart panels (line / bars / hbar / pie).
 */
function reportCharts(string $type, array $report): array {
    $rows = $report['rows'] ?? [];
    $pair = fn(array $m): array => array_map(fn($k,$v)=>[$k,$v], array_keys($m), array_values($m));
    switch($type){
    case 'sales':
        return [['type'=>'line','title'=>'Daily sales total','data'=>$rows,'xKey'=>'date','yKey'=>'total','color'=>[212,175,55]]];
    case 'orders':
        $done=0; $pending=0; $byType=[];
        foreach($rows as $r){
            if(in_array(strtolower((string)($r['status']??'')),['served','delivered'],true)) $done++; else $pending++;
            $t=(string)($r['order_type']??'other'); $byType[$t]=($byType[$t]??0)+1;
        }
        return [
            ['type'=>'pie','title'=>'Done vs Remaining','data'=>[['Done',$done],['Remaining',$pending]],'colors'=>[[52,211,153],[239,68,68]]],
            ['type'=>'pie','title'=>'Orders by type','data'=>$pair($byType)],
        ];
    case 'payments':
        $byGateway=[]; $byStatus=[];
        foreach($rows as $r){
            $g=(string)($r['gateway']??'other'); $byGateway[$g]=($byGateway[$g]??0)+(float)($r['amount']??0);
            $s=(string)($r['status']??'other'); $byStatus[$s]=($byStatus[$s]??0)+1;
        }
        return [
            ['type'=>'pie','title'=>'Revenue by gateway','data'=>$pair($byGateway)],
            ['type'=>'pie','title'=>'Transactions by status','data'=>$pair($byStatus)],
        ];
    case 'deliveries':
        $byStatus=[]; $byDriver=[];
        foreach($rows as $r){
            $s=(string)($r['status']??'other'); $byStatus[$s]=($byStatus[$s]??0)+1;
            $d=(string)($r['driver']??'Unassigned'); $byDriver[$d]=($byDriver[$d]??0)+1;
        }
        arsort($byDriver);
        return [
            ['type'=>'hbar','title'=>'Deliveries by driver','data'=>array_map(fn($k,$v)=>['label'=>$k,'value'=>$v],array_keys($byDriver),array_values($byDriver)),'color'=>[45,212,191]],
            ['type'=>'pie','title'=>'By status','data'=>$pair($byStatus)],
        ];
    case 'rooms':
        $byStatus=[]; $byType=[];
        foreach($rows as $r){
            $s=(string)($r['status']??'other'); $byStatus[$s]=($byStatus[$s]??0)+1;
            $t=(string)($r['type']??'other'); $byType[$t]=($byType[$t]??0)+1;
        }
        return [
            ['type'=>'pie','title'=>'Room status','data'=>$pair($byStatus)],
            ['type'=>'pie','title'=>'Rooms by type','data'=>$pair($byType)],
        ];
    case 'items':
        $top=array_slice($rows,0,12);
        return [['type'=>'hbar','title'=>'Top items by revenue','data'=>array_map(fn($r)=>['label'=>$r['name']??'Item','value'=>(float)($r['revenue']??0)],$top),'color'=>[212,175,55]]];
    case 'inventory':
        $low=count(array_filter($rows,fn($r)=>(float)($r['reorder_level']??0)>0 && (float)($r['stock_qty']??0)<=(float)($r['reorder_level']??0)));
        $top=array_slice($rows,0,12);
        return [
            ['type'=>'hbar','title'=>'Stock on hand (top 12)','data'=>array_map(fn($r)=>['label'=>$r['name']??'Item','value'=>(float)($r['stock_qty']??0)],$top),'color'=>[96,165,250]],
            ['type'=>'pie','title'=>'Stock health','data'=>[['Adequate',max(0,count($rows)-$low)],['Low stock',$low]],'colors'=>[[96,165,250],[239,68,68]]],
        ];
    case 'expenses':
        return [['type'=>'bars','title'=>'Expenses by day','data'=>$rows,'xKey'=>'expense_date','yKey'=>'amount','color'=>[244,114,182]]];
    default:
        return [];
    }
}
