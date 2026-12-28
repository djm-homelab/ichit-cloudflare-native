<?php 
$backPage = "index.php?p=maintstock";
if(isset($cleanPOST['prod_id'])){
    extract($cleanPOST);
    $product=new product($prod_id);
    $product->addstock($qty, $price);
    showMessage("QTY: $qty added to product $product->name");
}

?>

<h3> Add Stock </h3>
<form action="index.php?p=addstock" method="POST">
    Select product:
    <select name="prod_id">
        <?php listproducts()?>
    </select>
    <p>Quantity:
        <input type="text" name="qty"></p>
    <p>Price Paid:
        <input type="text" name="price"></p>
    <input type="submit" value="Add Stock">
</form>