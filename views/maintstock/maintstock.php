
<form action = "index.php" method = "get">
            
<input type='button' value='Restock' onclick='window.location.href="index.php?p=addstock"'>
<input type='button' value='Write off stock' onclick='window.location.href="index.php?p=wostock"'>
<input type='button' value='Stocktake' onclick='window.location.href="index.php?p=takestock"'>

</form>

<?php $backPage = "index.php?p=maint"; ?>
