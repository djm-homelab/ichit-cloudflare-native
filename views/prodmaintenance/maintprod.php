<H2>Product Maintenance</H2>
<form action = "index.php" method = "get">
<input type='button' value='New Product' onclick='window.location.href="index.php?p=creprod"'>
<input type='button' value='Modify Product' onclick='window.location.href="index.php?p=modprod&s=1"'>

    <input type='button' value='New Category' style='margin-top: 100' onclick='window.location.href="index.php?p=crecatprod"'>
    <input type='button' value='Modify Category' onclick='window.location.href="index.php?p=modcatprod&s=1"'>

</form>
<?php $backPage = "index.php?p=maint"; ?>
