<?php 
$backPage = "index.php?p=maintstock";
if(isset($cleanPOST['product_id'])){
    extract($cleanPOST);
    $product=new product($prod_id);
    $product->writeoff($qty, $comment);
    showMessage("QTY: $qty written off from $product->name");
}

?>

<h3> Write Off Stock </h3>
<form action="index.php?p=wostock" method="POST">
    Select product:
    <select name="product_id">
        <?php listproducts()?>
    </select>
    <p>Quantity:
        <input type="number" name="qty"></p>
    <p>Comment:
        <input type="text" name="comment"></p>
    <input type="submit" value="Write off">
</form>