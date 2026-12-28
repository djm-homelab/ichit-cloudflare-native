This will Export a report of the journal table and then Purge all journal data from the table.
<br>
Dump the database to a file then click OK if you really understand what you're about to do.

<input type='button' value='Dump Database first' onclick='window.location.href="index.php?p=dumpdb"'>
<input type='button' value='OK' style='margin-top: 100' onclick='window.location.href="index.php?p=expjnl&c=1"'>    
    <?php
$backPage = "index.php?p=maint";
   
if(isset($cleanGET['c']))
{
    /*$dtg = date(DATE_FORMAT);
    $reportTitle = "Complete Journal as at $dtg";
    $fileName = "$dtg-journalexport";
    $query =  "SELECT event_types.event_description, members.last_name, products.product_name, journal.timestamp, journal.value, journal.comment  FROM journal "
            . "LEFT JOIN event_types ON journal.event_type=event_types.event_type "
            . "LEFT JOIN members ON journal.member_id=members.member_id "
          . "LEFT JOIN products ON journal.product_id=products.product_id ";

    $fullFilename= generateReportFromQuery($reportTitle, $fileName, $query);
    showMessage("Report saved as <br><small> $fullFilename</small>");
    queryMysql("TRUNCATE TABLE `journal`");

    */
    $dtg = date(DATE_FORMAT);
    $reportTitle = "Complete database dump in human readable form - $dtg";
    $filename = "$dtg-journalexport";
    $journalQuery = "select journal.timestamp as 'Timestamp', 
                    event_types.event_description as 'Event Description',
                     concat(members.first_name, \" \", members.last_name) as 'Member Name',
                      item.name as 'Item Name', 
                      journal.comment as 'Comment' 
                      from journal 
                            left join members on members.m_id=journal.member_id 
                            left join item on journal.product_id=item.prod_id 
                            left join event_types on journal.event_type= event_types.event_type;";

    $restockQuery = "select restock.dtg as 'Date/Time', 
                            item.name as 'Item Name',
                            restock.qty as 'Quantity', 
                            restock.price as 'Purchase Price' 
                                from restock 
                                left join item on restock.prod_id = item.prod_id;";

    $purchaseQuery = "select dtg as 'Date/Time', 
                            concat(members.first_name, ' ', members.last_name) as 'Member Name',
                            item.name as 'Item Name' 
                                from purchase 
                                left join members on purchase.m_id= members.m_id 
                                left join item on purchase.prod_id=item.prod_id";

    $paymentQuery = "select dtg as 'Date/Time', 
                            concat(members.first_name, ' ', members.last_name) as 'Member Name', 
                            amount, 
                            method 
                                from payment 
                                left join members on payment.m_id = members.m_id;";

 $outfileData =  "<H2> Admin Journal </H2> <br>". echoTable($journalQuery) . "<br>";
 $outfileData .= "<H2> Restock History </H2> <br>". echoTable($restockQuery) . "<br>";
 $outfileData .= "<H2> Purchase History </H2> <br>". echoTable($purchaseQuery) . "<br>";
 $outfileData .= "<H2> Payment History </H2> <br>". echoTable($paymentQuery) . "<br>";

 $fullFileName = generateReportFromData($reportTitle,$filename,$outfileData);
 $fileLink = $fullFilename . ".pdf";
    showMessage("Report saved as: <br><small> <a href='/../_reports/$fileLink' download> $fullFilename </a> </small>");$date = date(DATE_FORMAT);
echo exec("sudo mysqldump -u ichit -pminstrelboy --database --add-drop-database --add-drop-table ichit --result-file=/var/www/html/ichit/ichit/sqldump/SQLDUMP-$date.sql");

queryMysql("TRUNCATE TABLE `journal`");
queryMysql("TRUNCATE TABLE `restock`");
queryMysql("TRUNCATE TABLE `purchase`");
queryMysql("TRUNCATE TABLE `payment`");

}