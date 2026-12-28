<?php
/**
 * Created by PhpStorm.
 * User: danny
 * Date: 1/1/2017
 * Time: 11:14 AM
 */


$backPage = "index.php?p=maintprod";
if ($cleanPOST) {
    $category = new category();
    if (!$cleanPOST['cat_name']=="") {
        extract($cleanPOST);
        if($category->newCat($cat_name,$default_price)) {
            showMessage("Creation Successful, Category ID: " . $category->getCategoryId());
        }
    }
    else {
        showMessage ("Input missing.<br> Please try again.");
    }
}
?>

<form  action ="index.php?p=crecatprod" method="POST">
    <p>
        Category Name:
        <input type="text" required name="cat_name">
    </p>
    <p>
        Default Price:
        <input type="number" required min='0' value = '0' step = '0.01' name="default_price">
    </p>
    <input type="submit" class='submit' value="Create Category">
</form>