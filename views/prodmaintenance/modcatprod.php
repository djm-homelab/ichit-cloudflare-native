<!--/**
* Created by PhpStorm.
* User: danny
* Date: 1/1/2017
* Time: 11:15 AM
*/ -->
<?php
echo "<H2> Modify Category </H2>";
if(isset($cleanGET['s'])){
    switch($cleanGET['s']){
        case "1":
            listCategories();
            break;
        case "2":
            showform();
            break;
        case "3":
            updatecat();
            break;
        case "4":
            deletecat();
            break;
        default:
            showMessage("Invalid parameters. Please return home and try again.");
    }
}
else showMessage("Invalid parameters. Please return home and try again.");

function deletecat() {
    global $cleanGET;

    if(isset($cleanGET['cat'])) {
        $category = new category($cleanGET['cat']);
        $name = $category->getCategoryName();
        $category->deleteCategory();
        showMessage("Category: $name deleted.");
        listCategories();
    }
    else {
        showMessage("Unspecified error. Please try again");
        listCategories();
    }
}
function updatecat(){
    global $cleanPOST;
    if(isset($cleanPOST['cat_id'])) {
        $category = new category($cleanPOST['cat_id']);
        extract($cleanPOST);
        if(isset($cat_name))      $category->setCategoryName($cat_name);
        if(isset($default_price)) $category->setDefaultPrice($default_price);
        showMessage("$cat_name successfully updated.");
        listCategories();
    }
    else {
        showMessage("Unspecified error. Please try again");
        listCategories();
    }
}


function showform(){
    global $cleanPOST;
    global $cleanGET;
    if(!isset($cleanGET['cat_id'])){
        showMessage("Invalid parameters. Please return home and try again.");
    }
    else{
        $cat = new category($cleanGET['cat_id']);
        include "modcatform.php";
    }
}

function listCategories(){
    $resultarray = queryMysql("SELECT * FROM category ORDER BY cat_id");
    for($i = 0; $i< $resultarray->num_rows; $i++) {
        $resultarray->data_seek($i);
        $row = $resultarray->fetch_assoc();
        extract($row);
        echo "<input type='button' value=\"$cat_name\" onclick='window.location.href=\"index.php?p=modcatprod&s=2&cat_id=$cat_id\"'>";
    }
}

$backPage = "index.php?p=maintprod";