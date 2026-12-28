<?php
$backPage = "index.php?p=reports";
if(isset($cleanGET['f'])){
    if($cleanGET['f']=='m'){
        echo "<h3>Member Balances</h3>";
        $queryString= "SELECT rank_abbrev, last_name, first_name, balance "
            ."FROM members "
            ."NATURAL JOIN rank "
            ."ORDER BY rank_id DESC, last_name ASC";
        $checkKey="balance";
        $noticeLevel=$settings['member_notice'];
        $warningLevel=$settings['member_warning'];
        $greenLevel=$settings['member_green'];
        $direction = 1;
        $fileName= "_member_balances";
        $reportTitle = "Member Balances";
    }
    
    elseif($cleanGET['f']=='p'){
        echo "<h3>Current Stock Levels</h3>";
        $queryString= "SELECT name, stock "
        . "FROM item "
        . "WHERE stocktaken='1' "
        . "ORDER BY category";

        $checkKey="stock";
        $noticeLevel=$settings['stock_notice'];
        $warningLevel=$settings['stock_warning'];
        $greenLevel=$settings['stock_green'];
        $direction = 0;
        $fileName= "_stock_levels";
        $reportTitle = "Stock Levels";
    }
}
if(isset($cleanGET['s'])){
    $fullFilename = generateReportFromQuery($reportTitle,
                                    $fileName, 
                                    $queryString, 
                                    $checkKey, 
                                    $noticeLevel,
                                    $warningLevel, 
                                    $greenLevel, 
                                    $direction);

    $fileLink = $fullFilename . ".pdf";
    showMessage("Report saved as: <br><small> <a href='/../_reports/$fileLink' download> $fullFilename </a> </small>");$date = date(DATE_FORMAT);
}
echo "<div class='innerwindow'>";
echo echoTable($queryString,$checkKey,$noticeLevel,$warningLevel, $greenLevel, $direction);
echo "</div>";

$f=$cleanGET['f'];
echo "<input type='button' "
        . "style='position: absolute; bottom: 10px; left: 0;' "
        . "value='Save to file' "
        . "onclick='window.location.href=\"index.php?p=balrpt&f=$f&s=1\"'>";
