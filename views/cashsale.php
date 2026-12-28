<?php
include "../includes/prodfunc.php";
if(!(isset($cleanGET['val']))) $runningTotal=0;
else $runningTotal=$cleanGET['val'];
//finalise with current running total and write to journal. reset running total.
if(isset($cleanGET['f']))
{
    //journal(EVENT_FINANCE_CASH_SALE, NULL, NULL, NULL, $runningTotal, "Cash Sale", NULL);
    showMessage("Owing: $$runningTotal");
    journal(EVENT_FINANCE_CASH_SALE,NULL,NULL,"$$runningTotal paid for cash sales");
    $runningTotal=0;

}
if($runningTotal == 0) $backPage = "index.php?p=chit&r=chit";
//if referred with product id, record purchase.
if(isset($cleanGET['pr']))
{
    $product_id=$cleanGET['pr'];
    $product=new product($product_id);
    $product->purchase(1);
    journal(EVENT_FINANCE_CASH_SALE,NULL,$product_id,"Cash sale of $product->name");
}
//begin writing page
echo "<h3> CASH SALE </h3>";
echo "Running Total: $". $runningTotal;      
echo "<input type='button' value='Done' style='margin-bottom:100' onclick='window.location.href=\"index.php?p=cashsale&val=$runningTotal&f=1\"'>";
listProductsByCategories();

//function declaration
function listProductsByCategories(){
    $catlist=queryMysql("SELECT * FROM category");
    $rows = $catlist->num_rows;
    for($i=0; $i < $rows; $i++) {
        $catlist->data_seek($i);
        $category_current = $catlist->fetch_array(MYSQLI_ASSOC);
        extract($category_current);
        $prodlist = queryMysql("SELECT * FROM item WHERE category=\"$cat_id\" and active='1'");
        if (!$prodlist->num_rows == 0) {
            //echo "<div class='prod_cat_title' onclick='toggle_visibility(\"$category_name\")'> $category_name - $$category_price </div>";
            echo "<input type ='button' class='prod_cat_title' value =\"$cat_name\" onclick='toggle_visibility(\"$cat_name\")'>";
            echo "<div id='$cat_name' class='prod_cat_list'>";

            //Echo "<br><p>$cat_name ($$default_price)";
            //$prodlist = queryMysql("SELECT * FROM item WHERE category=\"$cat_id\" and active='1'");
            $rowsj = $prodlist->num_rows;

            for ($j = 0; $j < $rowsj; $j++) {
                $prodlist->data_seek($j);
                $product_current = $prodlist->fetch_array(MYSQLI_ASSOC);
                extract($product_current);
                $product = new product($prod_id);
                global $runningTotal;
                $newTotal = $runningTotal + $product->price;
                echo "<input type='button' value='$product->name - $product->price' onclick='window.location.href=\"index.php?p=cashsale&val=$newTotal&pr=$product->prod_id\"'>";

            }
            echo "<br></p>";
            echo "</div>";
        }

    }
}