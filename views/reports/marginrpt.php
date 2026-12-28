<?php
/**
 * Created by PhpStorm.
 * User: danny
 * Date: 1/15/2017
 * Time: 11:26 AM
 */
$backPage = "index.php?p=reports";
/** @var String $queryString */
$queryString = "SELECT name, 
                      CostPerUnit, 
                      SalePrice, 
                      (SalePrice - CostPerUnit) AS 'Margin ($)', 
                    (((SalePrice-CostPerUnit)/SalePrice)*100) AS 'Margin (%)' FROM 
                        ( SELECT prod_id, 
                                  name, 
                                  (totalprice/totalqty) AS CostPerUnit, 
                                  price AS SalePrice  FROM 
                                      ( SELECT prod_id, SUM(qty) totalqty , SUM(price) totalprice 
                                          FROM restock GROUP BY prod_id ) AS fart NATURAL JOIN item ORDER BY category, name) AS o2";

if (isset($cleanGET['s'])) {
    $date = date(DATE_FORMAT);
    $fileName = generateReportFromQuery("Profit Margins At $date", "_profit_margins",$queryString);
    $fileLink = $filename . ".pdf";
    showMessage("Report saved as: <br><small> <a href='/../_reports/$fileLink' download> $fullFilename </a> </small>");$date = date(DATE_FORMAT);
}

echo "<div class='innerwindow'>";
echo echoTable($queryString,NULL,NULL,NULL,NULL,NULL);
echo "</div>";

echo "<input type='button' "
    . "style='position: absolute; bottom: 10px; left: 0;' "
    . "value='Save to file' "
    . "onclick='window.location.href=\"index.php?p=marginrpt&s=1\"'>";