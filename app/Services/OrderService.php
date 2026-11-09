<?php
namespace App\Services;
use App\Core\Database;

class OrderService {
    public static function create(Database $db, array $data, bool $holdUntilPaid=false): int {
        $db->begin();
        try {
            $branch=(int)$data['branch_id'];
            $customer=$data['customer'] ?? null;
            $items=$data['items'] ?? [];
            if(!$items) throw new \InvalidArgumentException('Order requires items');
            $subtotal=0;
            $resolved=[];
            foreach($items as $item){
                $p=$db->one("SELECT mi.* FROM menu_items mi
                             JOIN menu_categories mc ON mc.id=mi.category_id
                             WHERE mi.id=? AND mi.branch_id=? AND mi.is_active=1 AND mc.is_active=1",
                             [(int)$item['menu_item_id'],$branch]);
                if(!$p) throw new \InvalidArgumentException('Invalid menu item');
                $qty=max(1,(float)$item['quantity']);
                $line=$qty*(float)$p['price'];
                $subtotal += $line;
                $resolved[]=['p'=>$p,'qty'=>$qty,'line'=>$line];
            }
            $tax=(float)($data['tax'] ?? 0);
            $delivery=(float)($data['delivery_fee'] ?? 0);
            $discount=(float)($data['discount'] ?? 0);
            $total=max(0,$subtotal+$tax+$delivery-$discount);
            $orderNo='ORD-'.date('YmdHis').'-'.random_int(100,999);

            $customerId=$data['customer_id'] ?? null;
            $addressId=null;
            if(($data['order_type']??'dine_in')==='delivery' && isset($data['customer']['name']) && $data['customer']['name']!==''){
                $name=$data['customer']['name']; $phone=$data['customer']['phone']??'';
                $existing=null;
                if($phone!=='') $existing=$db->one("SELECT id FROM customers WHERE phone=? LIMIT 1",[$phone]);
                if(!$existing) $existing=$db->one("SELECT id FROM customers WHERE name=? LIMIT 1",[$name]);
                if(!$existing){
                    $db->insert("INSERT INTO customers(name,phone) VALUES(?,?)",[$name,$phone]);
                    $existing=$db->one("SELECT id FROM customers WHERE name=? AND (phone=? OR ?='') ORDER BY id DESC LIMIT 1",[$name,$phone,$phone]);
                }
                $customerId=$existing['id'];
                if(!empty($data['customer']['address']) || isset($data['customer']['lat'],$data['customer']['lng'])){
                    $db->execute(
                        "INSERT INTO customer_addresses(customer_id,label,address,latitude,longitude) VALUES(?,?,?,?,?)",
                        [$customerId,$data['customer']['label']??'Delivery','app/'.$data['customer']['address']??'',(float)($data['customer']['lat']??0),(float)($data['customer']['lng']??0)]);
                    $addressId=(int)$db->pdo()->lastInsertId();
                }
            }

            $oid=$db->insert("INSERT INTO orders(order_no,branch_id,customer_id,table_id,order_type,status,subtotal,tax,discount,delivery_fee,total,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
                [$orderNo,$branch,$customerId,$data['table_id']??null,$data['order_type']??'dine_in',$holdUntilPaid?'pending_payment':'new',$subtotal,$tax,$discount,$delivery,$total,$data['notes']??null]);
            foreach($resolved as $x){
                $db->execute("INSERT INTO order_items(order_id,menu_item_id,quantity,unit_price,total) VALUES(?,?,?,?,?)",
                    [$oid,$x['p']['id'],$x['qty'],$x['p']['price'],$x['line']]);
            }
            if(!$holdUntilPaid){
                // Fulfil immediately for cash orders. Online orders are held as
                // 'pending_payment' until the backend verifies the payment with
                // the provider (see fulfillPaidOrder in public/api.php).
                $db->execute("INSERT INTO kitchen_orders(order_id,status) VALUES(?,?)",[$oid,'new']);
                if(($data['order_type']??'dine_in')==='delivery'){
                    $db->execute(
                        "INSERT INTO delivery_orders(order_id,address_id,zone_id,driver_id,status)
                         VALUES(?,?,?,?,?)",
                        [$oid,$addressId?:null,$data['zone_id']??null,null,'pending']);
                }
            }
            $db->execute(
                "INSERT INTO audit_logs(user_id,action,entity_type,entity_id) VALUES(?,?,?,?)",
                [null,'order_created','order',$oid]);
            $db->commit(); return $oid;
        } catch(\Throwable $e){$db->rollback(); throw $e;}
    }
}
