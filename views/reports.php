<?php 
$backPage = "index.php?p=maint";
?>
<p>
    <h2> Quick Reports</h2>
    <input type='button' value='Member Balances' onclick='window.location.href="index.php?p=balrpt&f=m"'>
    <input type='button' value='Stock Levels' onclick='window.location.href="index.php?p=balrpt&f=p"'>
    <input type='button' value='Quick Stats'  onclick='window.location.href="index.php?p=quickstatrpt"'>
    <input type='button' value='Profit Margins' onclick='window.location.href="index.php?p=marginrpt"'>

</p>
<p>
    <h2>Detailed Reports</h2>
    <input type='button' value='Review Journal' onclick='window.location.href="index.php?p=reviewrpt"'>
    <input type='button' value='Review Generated Reports' onclick='window.location.href="index.php?p=listrpt&pr=0"'>
    <input type='button' value='Print Generated Reports' onclick='window.location.href="index.php?p=listrpt&pr=1"'>
    <input type='button' value='Generate Bills' onclick='window.location.href="index.php?p=bills"'>
</p>
