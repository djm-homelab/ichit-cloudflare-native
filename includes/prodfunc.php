<?php


function listCat($select = "",$showPrice = FALSE) {
    $catlist=queryMysql("SELECT * FROM category");
    $rows = $catlist->num_rows;
    for($i=0; $i < $rows; $i++) {
        $catlist->data_seek($i);
        $category_current=$catlist->fetch_array(MYSQLI_ASSOC);
        extract($category_current);
        $displayText = $cat_name . ($showPrice? " - $$default_price" : "");
        if ($cat_id === $select) {
        echo "<option value='$cat_id' selected data-price='$default_price'>$displayText</option>";
        }
        else echo "<option value='$cat_id' data-price='$default_price' >$displayText</option>";
    }        
}

function listproducts(){
    $products=queryMysql("SELECT * FROM item ORDER BY category");
    $rows=$products->num_rows;
    for($i=0; $i<$rows; $i++){
        $products->data_seek($i);
        $product=$products->fetch_array(MYSQLI_ASSOC);
        extract($product);
        echo "<option value='$prod_id'> $name </option>";
    }
}
