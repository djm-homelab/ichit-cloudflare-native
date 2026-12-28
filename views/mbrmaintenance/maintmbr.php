<H2> Member Maintenance</H2>

<form action = "index.php" method = "get">
            
<input type='button' value='New Member' onclick='window.location.href="index.php?p=crembr"'>
<input type='button' value='Modify Member' onclick='window.location.href="index.php?p=modmbr"'>
<input type='button' value='Delete Member' onclick='window.location.href="index.php?p=delmbr"'>
<input type='button' value='Record Payment' onclick='window.location.href="index.php?p=paymbr&r=paymbr"'>
<input type='button' value='Add Subs' onclick='window.location.href="index.php?p=addsub"'>
<input type='button' value='Add Amount to Balance' onclick='window.location.href="index.php?p=addamt&r=addamt"'>

</form>
<?php $backPage = "index.php?p=maint"; ?>