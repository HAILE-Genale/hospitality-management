<?php
error_reporting(E_ALL);
ini_set('display_errors', 1);
require __DIR__.'/../app/bootstrap.php';
use App\Core\Response;
use App\Core\Auth;
use App\Core\Database;
use App\Services\OrderService;

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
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

try {
switch($action){

/* ============ AUTH ============ */
case 'auth':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    $email=$input['email']??''; $pass=$input['password']??'';
    if(!Auth::attempt($db,$email,$pass)) Response::json(['error'=>'Invalid credentials'],401);
    Response::json(['user'=>curUser($db)]);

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
    $image=$input['image']??'';
    if(!$cat || $name==='') Response::json(['error'=>'Category and name required'],422);
    $id=$db->insert("INSERT INTO menu_items(branch_id,category_id,name,description,price,image,is_active) VALUES(?,?,?,?,?,?,1)",
        [$branch,$cat,$name,$input['description']??null,$price,$image]);
    Response::json(['success'=>true,'id'=>$id]);

case 'menu_update_item':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin','manager']);
    $id=(int)($input['id']??0);
    if(!$id) Response::json(['error'=>'Item id required'],422);
    if(!$db->one("SELECT id FROM menu_items WHERE id=?",[$id])) Response::json(['error'=>'Item not found'],404);
    $cat=isset($input['category_id']) ? (int)$input['category_id'] : null;
    $name=isset($input['name']) ? trim($input['name']) : null;
    $price=isset($input['price']) ? (float)$input['price'] : null;
    $description=array_key_exists('description',$input) ? $input['description'] : null;
    $image=array_key_exists('image',$input) ? $input['image'] : null;
    $is_active=isset($input['is_active']) ? (int)$input['is_active'] : null;

    $fields=[]; $params=[];
    if($cat!==null){ $fields[]='category_id=?'; $params[]=$cat; }
    if($name!==null && $name!==''){ $fields[]='name=?'; $params[]=$name; }
    if($price!==null){ $fields[]='price=?'; $params[]=$price; }
    if(array_key_exists('description',$input)){ $fields[]='description=?'; $params[]=$input['description']; }
    if(array_key_exists('image',$input)){ $fields[]='image=?'; $params[]=$input['image']; }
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
    $item=$db->one("SELECT id,name FROM menu_items WHERE id=?",[$id]);
    if(!$item) Response::json(['error'=>'Item not found'],404);
    // Hard delete means the row is gone for good. Keep order/receipt history intact.
    $used=$db->one("SELECT COUNT(*) AS c FROM order_items WHERE menu_item_id=?",[$id]);
    if((int)($used['c']??0)>0){
        Response::json(['error'=>'This item appears in existing orders and cannot be permanently deleted. Hide it from the menu instead.'],409);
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
    if(!$cid){ $db->insert("INSERT INTO customers(name,phone) VALUES(?,?)",[$name,$phone]); $cid=$db->one("SELECT id FROM customers WHERE phone=? LIMIT 1",[$phone]); }
    $cid=$cid['id'];
    $no='RSV-'.date('YmdHis').'-'.random_int(100,999);
    $status=($input['status']??'pending');
    $total=(float)($input['total']??0);
    $rs=(int)($input['room_id']??0);
    $id=$db->insert(
        "INSERT INTO reservations(reservation_no,branch_id,room_id,customer_id,check_in,check_out,adults,children,status,total,notes)
         VALUES(?,?,?,?,?,?,?,?,?,?,?)",
        [$no,$branch,$rs?:null,$cid,$input['check_in'],$input['check_out'],(int)($input['adults']??1),(int)($input['children']??0),$status,$total,$input['notes']??null]);
    if(in_array($status,['confirmed','checked_in'],true) && $rs){
        $db->execute("UPDATE rooms SET status='occupied' WHERE id=?",[$rs]);
    }

    // Send payment for the reservation immediately
    $paymentResult=['success'=>true,'status'=>'paid','reference'=>$no];
    $gateway=($input['payment']??'cash');
    if($gateway!=='cash'){
        try {
            $g=\App\Services\PaymentService::gateway($gateway);
            $paymentResult=$g->initiate([
                'reservation_id'=>$id,
                'gateway'=>$gateway,
                'amount'=>$total,
                'currency'=>$input['currency']??'ETB',
                'customer'=>['name'=>$name,'phone'=>$phone],
            ]);
        } catch(\Throwable $e){
            $paymentResult=['success'=>false,'status'=>'error','message'=>$e->getMessage()];
        }
    }
    $pRef=$paymentResult['reference']??('PEND-'.bin2hex(random_bytes(5)));
    $pStatus=$paymentResult['status']==='paid'?'paid':'pending';
    $db->execute("INSERT INTO payments(reservation_id,gateway,reference,amount,currency,status,metadata,paid_at) VALUES(?,?,?,?,?,?,?,?)",
       [$id,$gateway,$pRef,$total,$input['currency']??'ETB',$pStatus,json_encode($paymentResult),$pStatus==='paid'?date('Y-m-d H:i:s'):null]);

    Response::json(['success'=>true,'id'=>$id,'reservation_no'=>$no,'tracking'=>$no,'payment'=>$paymentResult,'payment_status'=>$pStatus],201);

case 'reservation_status':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    $id=(int)$input['id']; $status=$input['status'];
    $db->execute("UPDATE reservations SET status=? WHERE id=?",[$status,$id]);
    $rs=$db->one("SELECT room_id FROM reservations WHERE id=?",[$id]);
    if($rs && $rs['room_id'] && in_array($status,['checked_out','cancelled'],true)){
        $db->execute("UPDATE rooms SET status='available' WHERE id=?",[$rs['room_id']]);
    }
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
    $id=OrderService::create($db,$input); Response::json(['success'=>true,'order_id'=>$id],201);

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
    // Open endpoint for public delivery
    $branch=(int)($input['branch_id']??1);
    $name=trim($input['customer_name']??''); $phone=trim($input['phone']??'');
    if($name==='' || $phone==='') Response::json(['error'=>'Name and phone required'],422);
    $cid=$db->one("SELECT id FROM customers WHERE phone=? LIMIT 1",[$phone]);
    if(!$cid){ $db->insert("INSERT INTO customers(name,phone) VALUES(?,?)",[$name,$phone]); $cid=$db->one("SELECT id FROM customers WHERE phone=? LIMIT 1",[$phone]); }
    $cid=$cid['id'];
    $email=trim($input['email']??'');
    if($email!=='') $db->execute("UPDATE customers SET email=? WHERE id=? AND (email IS NULL OR email='')",[$email,$cid]);

    $address=trim($input['address']??'');
    $aid=null;
    if($address!=='') $aid=$db->insert("INSERT INTO customer_addresses(customer_id,address) VALUES(?,?)",[$cid,$address]);

    $total=(float)($input['total']??0);
    $no='ORD-'.date('YmdHis').'-'.random_int(10,99);

    $oid=$db->insert("INSERT INTO orders(order_no,branch_id,customer_id,order_type,status,subtotal,total,notes) VALUES(?,?,?,'delivery','confirmed',?,?,?)",
        [$no,$branch,$cid,$total,$total,$input['notes']??null]);

    if(isset($input['items']) && is_array($input['items'])){
        foreach($input['items'] as $it){
            $db->insert("INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES(?,?,?,?,?)",
                [$oid,$it['id'],$it['quantity'],$it['price'],($it['quantity']*$it['price'])]);
        }
    }

    // Notify the kitchen so the order reaches staff
    $db->execute("INSERT INTO kitchen_orders(order_id,status) VALUES(?,?)",[$oid,'new']);

    // Create the delivery record for the dispatch board
    $db->insert("INSERT INTO delivery_orders(order_id,address_id,status) VALUES(?,?,'pending')",[$oid,$aid]);

    // Send the payment: record it against this order immediately
    $paymentResult=['success'=>true,'status'=>'paid','reference'=>$no];
    $gateway=($input['payment']??'cash');
    if($gateway!=='cash'){
        try {
            $g=\App\Services\PaymentService::gateway($gateway);
            $paymentResult=$g->initiate([
                'order_id'=>$oid,
                'gateway'=>$gateway,
                'amount'=>$total,
                'currency'=>$input['currency']??'ETB',
                'customer'=>['name'=>$name,'phone'=>$phone,'email'=>$email],
            ]);
        } catch(\Throwable $e){
            $paymentResult=['success'=>false,'status'=>'error','message'=>$e->getMessage()];
        }
    }
    $pRef=$paymentResult['reference']??('PEND-'.bin2hex(random_bytes(5)));
    $pStatus=$paymentResult['status']==='paid'?'paid':'pending';
    $db->execute("INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at) VALUES(?,?,?,?,?,?,?,?)",
       [$oid,$gateway,$pRef,$total,$input['currency']??'ETB',$pStatus,json_encode($paymentResult),$pStatus==='paid'?date('Y-m-d H:i:s'):null]);
    if($pStatus==='paid') $db->execute("UPDATE orders SET payment_status='paid' WHERE id=?",[$oid]);

    Response::json(['success'=>true,'order_id'=>$oid,'order_no'=>$no,'tracking'=>$no,'payment'=>$paymentResult,'payment_status'=>$pStatus]);

/* ============ PAYMENTS ============ */
case 'payment':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    $gateway=\App\Services\PaymentService::gateway($input['gateway']??'cash');
    $result=$gateway->initiate($input);
    $ref=$result['reference']??('PEND-'.bin2hex(random_bytes(5)));
    $status=$result['status']==='paid'?'paid':'pending';
    $payOrderId=(int)($input['order_id']??0);
    $db->execute("INSERT INTO payments(order_id,gateway,reference,amount,currency,status,metadata,paid_at) VALUES(?,?,?,?,?,?,?,?)",
       [$payOrderId?:null,$input['gateway']??'cash',$ref,$input['amount'],$input['currency']??'ETB',$status,json_encode($result),$status==='paid'?date('Y-m-d H:i:s'):null]);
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

/* ============ DELIVERY ============ */
case 'delivery_drivers':
    requireRole(curUser($db),['admin','manager','driver']);
    Response::json($db->all("SELECT * FROM delivery_drivers WHERE branch_id=? ORDER BY name",[(int)($_GET['branch_id']??1)]));

case 'delivery':
    requireRole(curUser($db),['admin','manager','driver']);
    $branch=(int)($_GET['branch_id']??1);
    $rows=$db->all(
        "SELECT do.id delivery_id, do.status delivery_status, do.driver_id, do.assigned_at, do.delivered_at,
                o.order_no,o.order_type,o.total,o.notes,o.created_at order_time,
                c.name customer_name, c.phone customer_phone,
                ca.address, ca.latitude, ca.longitude,
                dz.name zone_name,
                dd.name driver_name, dd.phone driver_phone
         FROM delivery_orders do
         JOIN orders o ON o.id=do.order_id
         LEFT JOIN customers c ON c.id=o.customer_id
         LEFT JOIN customer_addresses ca ON ca.id=do.address_id
         LEFT JOIN delivery_zones dz ON dz.id=do.zone_id
         LEFT JOIN delivery_drivers dd ON dd.id=do.driver_id
         WHERE o.branch_id=? ORDER BY do.id DESC",[$branch]);
    Response::json($rows);

case 'delivery_assign':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin','manager']);
    $delivery_id=(int)$input['delivery_id']; $driver_id=(int)$input['driver_id'];
    $db->execute("UPDATE delivery_orders SET driver_id=?,status='assigned',assigned_at=NOW() WHERE id=?",[$driver_id,$delivery_id]);
    $db->execute("UPDATE delivery_drivers SET status='busy' WHERE id=?",[$driver_id]);
    Response::json(['success'=>true]);

case 'delivery_status':
    if($_SERVER['REQUEST_METHOD']!=='POST') Response::json(['error'=>'POST required'],405);
    requireRole(curUser($db),['admin','manager','driver']);
    $status=$input['status']; $id=(int)$input['delivery_id'];
    // Normalize the simplified 'out' state to the stored 'out_for_delivery'
    if($status==='out') $status='out_for_delivery';
    $allowed=['pending','assigned','picked_up','out','out_for_delivery','delivered','failed'];
    if(!in_array($status,$allowed,true)) Response::json(['error'=>'Invalid status'],422);
    $do=$db->one("SELECT order_id,driver_id FROM delivery_orders WHERE id=?",[$id]);
    if(!$do) Response::json(['error'=>'Delivery not found'],404);
    $db->execute("UPDATE delivery_orders SET status=?, delivered_at=IF(? IN ('delivered','failed'),NOW(),delivered_at) WHERE id=?",[$status,$status,$id]);
    if(in_array($status,['delivered','failed'],true) && $do['driver_id']){
        $db->execute("UPDATE delivery_drivers SET status='available' WHERE id=?",[$do['driver_id']]);
    }
    $orderStatus=$status==='delivered' ? 'delivered' : ($status==='failed' ? 'cancelled' : ($status==='out_for_delivery' ? $status : 'confirmed'));
    $db->execute("UPDATE orders SET status=? WHERE id=?",[$orderStatus,$do['order_id']]);
    Response::json(['success'=>true]);

/* ============ USER MANAGEMENT ============ */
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

/* ============ DASHBOARD ============ */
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
