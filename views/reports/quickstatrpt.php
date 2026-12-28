<h2>Quick stats</h2>
<?php
$backPage = "index.php?p=reports";
$balances= getTotalBalances();
echo "<h3>Total amount outstanding to members:<br><b> $$balances</b></h3>";
echo "<input type='button' value='Go to Member Balances' style='margin-bottom:75' onclick='window.location.href=\"index.php?p=balrpt&f=m\"'>";
$stockValue= getStockValue();
echo "<h3><br>Total saleable value of stock:<br><b> $$stockValue </b><br></h3>";
echo "<input type='button' value='Go to Stock Levels' onclick='window.location.href=\"index.php?p=balrpt&f=p\"'>";


function getTotalBalances()
{   
    $totalOutstanding=0;
    $results = queryMysql("SELECT balance FROM members where 1");
    $numrows= $results->num_rows;
    for($i=0; $i<$numrows; $i++)
    {
        $results->data_seek($i);
        $number=$results->fetch_array(MYSQLI_ASSOC)['balance'];
        $totalOutstanding += $number;
    }
    return $totalOutstanding;
}

function getStockValue()
{
    $totalValue=0;
    $results = queryMysql("SELECT stock,price FROM item");
    $numrows= $results->num_rows;
    for($i=0; $i<$numrows; $i++)
    {
        $results->data_seek($i);
        $product=$results->fetch_array(MYSQLI_ASSOC);
        $productValue = $product['stock']*$product['price'];
        $totalValue += $productValue;
    }
    return $totalValue;
}