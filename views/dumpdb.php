<h3> Dump Database: </h3>
This will write the entire database to a file on the server.
<input type='button' value='Generate file' onclick='window.location.href="index.php?p=dumpdb&c=1"'>
<?php
$backPage = "index.php?p=maint";

if(isset($cleanGET['c']))
{
    $date = date(DATE_FORMAT);
    echo exec("sudo mysqldump -u ichit -pminstrelboy --database --add-drop-database --add-drop-table ichit --result-file=/var/www/html/ichit/ichit/sqldump/SQLDUMP-$date.sql");

    //$fileName= "/var/www/html/ichit/ichit/sqldump/" . date(DATE_FORMAT) . "rmcband.dumpfile.sql";
    //$execString = "xvfb-run -a mysqldump -u$dbusername -p$db_password rmcband > $fileName";
    //exec($execString);
    echo "<br>Database backed up to: <br> /var/www/html/ichit/ichit/sqldump/SQLDUMP-$date.sql <br>";
    echo "<input type='button' value='Home' onclick='window.location.href=\"index.php?\"'>";
}