<?php
  $backPage = "index.php?p=maintprod";
echo "<H2> Modify Product </H2>";
if (isset($cleanGET['s'])){
    if ($cleanGET['s']==1){

        listProductsByCategories();
    }
    elseif($cleanGET['s']==3)
    {
        //print_r($cleanPOST);
        if(!isset($cleanPOST['stocktaken'])) $cleanPOST['stocktaken']= 0;
        else $cleanPOST['stocktaken']= 1;

        if(!isset($cleanPOST['active'])) $cleanPOST['active'] = 0;
        else $cleanPOST['active'] = 1;

        $product=new product($cleanPOST['prod_id']);
        //echo $product->toString();
        extract($cleanPOST);
        $product->name =$prod_name;
        $product->stocktaken=$stocktaken;
        $product->price = $price;
        $product->active= $active;
        $product->category=$cat_id;
        $product->modify();
        
       // modifyProduct($cleanPOST);
        listProductsByCategories();
    }      
    elseif($cleanGET['s']==2)
    {
        $backPage = "index.php?p=modprod&s=1";
        global $cleanGET;
        $prod_id = $cleanGET['pr'];
        $product= new product($prod_id);
        include 'modprodform.php';
    }       
}
function renderform() {
    global $cleanGET;
    $prod_id = $cleanGET['pr'];
    $product= new product($prod_id);
    include 'modprodform.php';
}

  
function listProductsByCategories(){
    $catlist=queryMysql("SELECT * FROM category");
    $rows = $catlist->num_rows;
    for($i=0; $i < $rows; $i++) {
        $catlist->data_seek($i);
        $category_current=$catlist->fetch_array(MYSQLI_ASSOC);
        extract($category_current);
        Echo "<p>$cat_name";
        $prodlist = queryMysql("SELECT * FROM item WHERE category='$cat_id'");
        $rowsj=$prodlist->num_rows;
        for($j=0; $j < $rowsj; $j++) {
            $prodlist->data_seek($j);
            $product_current=$prodlist->fetch_array(MYSQLI_ASSOC);
            extract($product_current);
            echo "<input type='button' value=\"$name\" onclick='window.location.href=\"index.php?p=modprod&s=2&pr=$prod_id\"'>";
        }
        echo "<br></p>";
        }
}
