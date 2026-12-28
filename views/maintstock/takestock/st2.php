Count Quantites:
<?php
$backPage = "index.php?p=takestock&sub=st1";

$products=queryMysql("SELECT * FROM item ORDER BY category");
$rows=$products->num_rows;
?>
<form action="index.php?p=takestock&sub=st3" method="POST">
<table class="tables">
    <tr>
        <th>Product Name</th>
        <th>Count Quantity</th>
        <th>Expected Quantity</th>
        <th>Discrepancy</th>
    </tr>
    <?php
for($i=0; $i<$rows; $i++){
    $products->data_seek($i);
    $product=$products->fetch_array(MYSQLI_ASSOC);
    extract($product);
    $countQuantity = $cleanPOST[$prod_id];
    if(!($cleanPOST[$prod_id]=="")) {
        $discrepancy = $cleanPOST[$prod_id]-$stock ;
        
        if(!($discrepancy==0)) echo "<tr class='red'>";
        else echo "<tr>";
        $discrepancy = ($discrepancy > 0 ? "+":"-"). $discrepancy;
        echo "<td> $name </td>";
        echo "<td> $countQuantity</td>";
        echo "<td> $stock </td>";
        echo "<td> $discrepancy </td>";
        echo "</tr>";
        echo "<input type='hidden' name='$prod_id' value='$countQuantity'>";
    }
}
?>
    
</table>
    <input type="submit" value="Accept count quantities">
    NOTE: Accepting quantities will generate a PDF report and print it.
</form>