<H2> Maintenance </H2>
<form action = "index.php" method = "get">
            
<input type='button' value='Maintain Members' onclick='window.location.href="index.php?p=maintmbr"'>
<input type='button' value='Maintain Products' onclick='window.location.href="index.php?p=maintprod"'>
<input type='button' value='Maintain Stock' onclick='window.location.href="index.php?p=maintstock"'>
<input type='button' value='Reports' style='margin-top:100' onclick='window.location.href="index.php?p=reports"'>
<input type='button' value='Settings' onclick='window.location.href="index.php?p=settings"'>
<input type='button' value='Dump Database to file' onclick='window.location.href="index.php?p=dumpdb"'>
<input type='button' value='Export & Purge Journal' onclick='window.location.href="index.php?p=expjnl"'>
<input type='button' value='Set Date and Time' onclick='window.location.href="index.php?p=setdatetime"'>
<input type='button' value='Update iChit' onclick='window.location.href="index.php?p=update"'>
</form>

<?php $backPage = "index.php"; ?>
