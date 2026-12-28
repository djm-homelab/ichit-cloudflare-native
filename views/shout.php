<?php
$backPage = "index.php";
(double) $shoutBalance=$settings['shout'];
if(isset($cleanGET['pr']))
{
    $product=new product($cleanGET['pr']);
    $product->purchase(1);
    $settings['shout'] -= $product->price;
    $shoutBalance-= $product->price;
    writeSettings($settings);
    journal(EVENT_FINANCE_SHOUT_SALE, NULL, $product->prod_id,  "Sold as part of shout");
}
echo "<h3>The shout is on!<br>Balance left: $" . $shoutBalance . "</h3>";
listProductsByCategories();

echo "<p><h3>OR...</h3> </p> <input type='button' value='Put More Money Over' onclick='window.location.href=\"index.php?p=newshout\"'>";






function listProductsByCategories(){
    $catlist=queryMysql("SELECT * FROM category");
    $rows = $catlist->num_rows;
    for($i=0; $i < $rows; $i++) {
        $catlist->data_seek($i);
        $category_current=$catlist->fetch_array(MYSQLI_ASSOC);
        extract($category_current);
        global $shoutBalance;
        //if($category_price>$shoutBalance) continue;
        Echo "<p>$cat_name (Default: $$default_price)";
        $prodlist = queryMysql("SELECT * FROM item WHERE category=\"$cat_id\" and active='1'");
        $rowsj=$prodlist->num_rows;
        for($j=0; $j < $rowsj; $j++) {
            $prodlist->data_seek($j);
            $product_current=$prodlist->fetch_array(MYSQLI_ASSOC);
            extract($product_current);
            $product = new product($prod_id);
            echo $price >$shoutBalance ? "" : "<input type='button' value=\"$product->name - $$price\" onclick='window.location.href=\"index.php?p=shout&pr=$product->prod_id\"'>";
        }
        echo "<br></p>";
        }
}