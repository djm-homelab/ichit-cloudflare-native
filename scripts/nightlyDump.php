<?php

include "/var/www/html/ichit/ichit/includes/globalfunc.php";
include "/var/www/html/ichit/ichit/includes/sqlfunc.php";
include "/var/www/html/ichit/ichit/classes/member.php";
include "/var/www/html/ichit/ichit/classes/product.php";
readSettings();
$date = date(DATE_FORMAT);
exec("sudo mysqldump -u ichit -pminstrelboy --database --add-drop-database --add-drop-table ichit --result-file=/var/www/html/ichit/ichit/sqldump/SQLDUMP-$date.sql");

$yesterday = date("Y-m-d", strtotime ('-1 day'));
$yesterday .= " 00:00:00";
$currentDate = date("Y-m-d 00:00:00");
/*
    $dtg = date(DATE_FORMAT);
    $reportTitle = "Daily Activity Report for $currentDate";
    $fileName = "$dtg-journalexport";
    $query =  "SELECT event_types.event_description, members.last_name, products.product_name, journal.timestamp, journal.value, journal.comment "
            . "FROM journal "
            . "LEFT JOIN event_types ON journal.event_type=event_types.event_type "
            . "LEFT JOIN members ON journal.member_id=members.member_id "
            . "LEFT JOIN products ON journal.product_id=products.product_id "
            . "WHERE timestamp > '$yesterday'";
            echo $query;
     $fullFilename= generateReportFromQuery($reportTitle, $fileName, $query);
*/