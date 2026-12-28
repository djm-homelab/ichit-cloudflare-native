<h3>Enter Count Quantities:</h3>
<h4>(Leave blank to skip)</h4>
<form action="index.php?p=takestock&sub=st2" method="POST">

<?php
$products=queryMysql("SELECT * FROM item WHERE stocktaken='1' ORDER BY category ");
$rows=$products->num_rows;
for($i=0; $i<$rows; $i++){
    $products->data_seek($i);
    $product=$products->fetch_array(MYSQLI_ASSOC);
    extract($product);
    echo $name;
    echo "<input type=\"number\" name=\"$prod_id\"></p>";
   }
$backPage = "index.php?p=maintstock";
   ?>
    
    <input type='submit' value="Submit All"></input>
</form>