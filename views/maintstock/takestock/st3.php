<H3>Stock Update report </h3>
<?php
$unit_name = getUnitName();
$backPage = "index.php?p=maintstock";
$date= date(DATE_FORMAT);
$outputString = "<html>
    <head>
        <title>Stocktake Report</title>
        
        <link rel='stylesheet' type='text/css' href='../includes/stylerpt.css'>
    </head>
<body>
        <H1>Stocktake Report</H1>
        <H2>$unit_name Social Club </H2>
        <H2> $date </h2>
        <table class='tables'><tr>
        <th>Product Name</th>
        <th>Expected Quantity</th>
        <th> Count Quantity </th>
        <th> Discrepancy</th>
        </tr>";

foreach($cleanPOST as $product_id=>$countQuantity) {
    $product = new product($product_id);
    $discrepancy = $countQuantity - $product->stock;
    
    if($discrepancy!=0) {
        $outputString .= "<tr class='red'>";
    }
    else {
        $outputString .= "<tr>";
        $discrepancy = ($discrepancy > 0 ? "+":"-"). $discrepancy;
    }


    $outputString .= "<td>$product->name</td>
        <td>$product->stock</td>
        <td>$countQuantity </td>
        <td>$discrepancy</td>
        </tr>";
    if (!($product->stock==$countQuantity)) {
        $product->updateFromCount($countQuantity);
        echo "$product->name updated to stock level of $product->stock <br>";
    }

   
    }
    $outputString .= "</table> END OF COUNT REPORT </body></html>";
    GLOBAL $saveDir;
    $filename= $saveDir . $date . "_Stocktake_Report";
    //echo $filename;
    $handle = fopen("$filename.html", 'w');
    fwrite($handle , $outputString);
    fclose($handle);
    $execString = "xvfb-run -a wkhtmltopdf ". $filename. ".html " . $filename. ".pdf";
    exec($execString,$return);
    $execString= "lp " . $filename . ".pdf";
    exec($execString, $return);
    unlink("$filename.html");
    showMessage("Report Generated:</b><br> $filename.pdf");
    
?>
<input type='button' value='Home' onclick='window.location.href="index.php?p=maintstock"'>
