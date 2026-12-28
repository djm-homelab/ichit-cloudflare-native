<?php
$backPage = "index.php?p=reviewrpt";
extract($cleanPOST);
$fromDate .= " 00:00:00";
$toDate .= " 23:59:59";

echo "<br> <b>Date range:</b> <br> $fromDate <br><b> to </b><br> $toDate";
echo "<div class='innerwindow'>";

switch($l1){
    case 1:
        //event type

        $queryString.=" SELECT `timestamp` 'Date/Time', CONCAT_WS(' ', first_name, last_name) name, item.name 'Product Name', comment FROM journal LEFT JOIN members ON journal.member_id = members.m_id LEFT JOIN item ON journal.product_id = item.prod_id WHERE journal.event_type='$l2' ";
        $returnData = "<b>Journal for event type $l2 </b>";
        $returnData.=echoTable($queryString);
        echo $returnData;
        break;
    case 2:
        //member
        //purchase history table
        $member=new member($l2);
        $returnData = $member->getReport($fromDate,$toDate);
        echo $returnData;
        /*$query_array = array();
        $query_array['Purchase History'] =  "SELECT name, dtg FROM purchase LEFT JOIN item ON purchase.prod_id = item.prod_id WHERE m_id=$l2 ";
        $query_array['Payment History'] =  "SELECT dtg, amount, method FROM payment WHERE m_id=$l2 ";
        $query_array['Administrative Journal'] = "SELECT timestamp, event_description, product_name, comment from journal_member WHERE journal_member.member_id=$l2 ";

        $returnData =  "<b>Journal for $member->nameString</b>";
        foreach ($query_array as $subtitle=>$query) {
            $returnData .= "<p>";
            $returnData .= "<b>$subtitle:</b>";
            $returnData .= "<p>";
            $queryString .= "AND dtg BETWEEN '$fromDate' and '$toDate'";
            $returnData .= echoTable($query);
    }
        $reportTitle = $member->nameString . $fromDate . "-" . $toDate;
        echo $returnData;*/
        $fileName= str_replace(" ","_",strtolower("_journal_$member->nameString"));
        break;
    case 3:
        //product
        $query_array = array();
        $query_array['Sale History'] =  "SELECT CONCAT_WS(' ', first_name, last_name) name, dtg 'Date/Time' FROM purchase LEFT JOIN members ON purchase.m_id = members.m_id WHERE prod_id=$l2 ";
        $query_array['Restocking History'] =  "SELECT dtg 'Date/Time', qty, price FROM restock WHERE prod_id=$l2 ";
        $query_array['Administrative Journal'] = "SELECT timestamp, event_description, member_name, comment from journal_product WHERE product_id=$l2 ";

        $product=new product($l2);
        $returnData = "";
        $returnData .=  "<b>Journal for $product->name</b>";
        foreach ($query_array as $subtitle=>$query) {
            $returnData .= "<p>";
            $returnData .= "<b>$subtitle:</b>";
            $returnData .= "<p>";
            $queryString .= "AND dtg BETWEEN '$fromDate' and '$toDate'";
            $returnData .= echoTable($query);
        }
        $reportTitle = $product->name . $fromDate . "-" . $toDate;
        echo $returnData;
        $fileName= str_replace(" ","_",strtolower("_journal_$product->name"));
        break;
    }


echo "</div>";

if(isset($cleanPOST['s'])){
//    if(!file_exists($filename)){
//    $saveQuery = $queryString . " INTO OUTFILE '$filename' FIELDS TERMINATED BY ',' ENCLOSED BY '\"' LINES TERMINATED BY '\\n'";
//    $result=queryMysql($saveQuery);
//    showMessage("$filename saved!");
//    }
//    else showMessage("File already exists");
    global $saveDir;
    $fullFilename= generateReportFromData($reportTitle, $fileName, $returnData);
    $fileLink = $fullFilename . ".pdf";
showMessage("Report saved as: <br><small> <a href='/../_reports/$fileLink' download> $fullFilename </a> </small>");
}
echo "<form action='index.php?p=journalrpt' method='post'>";
echo "<input type='hidden' name='s' value='1'>";
foreach($cleanPOST as $key=>$value){
    echo "<input type='hidden' name='$key' value='$value'>";
}
echo "<input type='submit' style='position: absolute; bottom: 10px; left: 0;' value='Save to file'></form>";