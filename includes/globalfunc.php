<?php 
// globalfunc.php
// contains most of the function calls used throughout ichit
//

//Constants 
    //Event Codes for Database
CONST EVENT_MEMBER_CREATE = "100";
CONST EVENT_MEMBER_MODIFY = "101";
CONST EVENT_MEMBER_DELETE = "102";
CONST EVENT_PRODUCT_CREATE = "200";
CONST EVENT_PRODUCT_MODIFY = "201";
CONST EVENT_PRODUCT_DELETE = "202";
CONST EVENT_CATEGORY_CREATE = "300";
CONST EVENT_CATEGORY_MODIFY = "301";
CONST EVENT_CATEGORY_DELETE = "302";
CONST EVENT_STOCK_ADJ_SALE = "400";
CONST EVENT_STOCK_WRITEOFF = "401";
CONST EVENT_STOCK_RESTOCK = "402";
CONST EVENT_STOCK_ADJUST_UP = "403";
CONST EVENT_STOCK_ADJUST_DOWN = "404";
CONST EVENT_FINANCE_MEMBER_PAYMENT = "500";
CONST EVENT_FINANCE_CASH_SALE = "501";
CONST EVENT_FINANCE_SHOUT_SALE = "502";
CONST EVENT_ADD_SUBS="600";
CONST EVENT_ADD_OTHER_TO_BILL = "601";
CONST EVENT_MONEY_OVER = "602";
CONST EVENT_GENERATE_BILLS = "700";
CONST EVENT_BALANCE_SNAPSHOT = "701";
CONST EVENT_UNCHIT = "800";
   
    //Product active states
CONST PROD_ACTIVE = 1;
CONST PROD_INACTIVE = 0;
    //Constants & Global Variables - Program related
CONST DATE_FORMAT = "ymd_Hi";
global $saveDir;
    //Save directory for reports
        //for windows based server environments (not production system)
$saveDir = substr(PHP_OS, 0, 3) == "WIN" ? "C:\Users\danny\PhpstormProjects\ichit\_reports\\" : "/var/www/html/ichit/ichit/_reports/";


date_default_timezone_set("Australia/Canberra");


//Global function declarations

//reads settings from `settings` table in Mysql and writes to global $settings array
function readSettings()
{
    $result = queryMysql("Select * from settings");
    $rows=$result->num_rows;
    global $settings;
    $settings=array();
    for($i=0; $i<$rows; $i++) 
    {
        $result->data_seek($i);
        $row=$result->fetch_array(MYSQLI_ASSOC);
        $title=$row['title'];
        $value = $row['value'];
        $settings[$title]=$value;
    }     
    $result2 = queryMysql("Select * from unit_name");
    $settings['unit_name'] = $result2->fetch_array(MYSQLI_ASSOC)['name'];
}

    //writes new settings values to sql table
    //NB if $newSettings does not contain a particular setting key,
    //that setting will not be updated.

/**
 * @return mixed
 */
function getUnitName() {
    $value = queryMysql("Select * from `unit_name` where 1");
    return $value->fetch_array(MYSQLI_BOTH)[0];
}

/**
 * @param $newSettings
 */
function writeSettings($newSettings)
{
    //NB - Executes a separate query for each setting value
    foreach($newSettings as $key=>$value)
    {
        if($key=='unit_name') 
        {
            $queryString= "UPDATE unit_name SET name='$value' where 1";
            queryMysql($queryString);
        }
    else
        {
            $queryString= "UPDATE settings SET value=$value WHERE title = '$key'";
            queryMysql($queryString);
        }
    }  
}

    //Writes a line to the journal table in MySQL, automatically inserts null values into columns which autopopulate/autoincrement.
function journal($event_type, $member_id, $product_id, $comment)
{
    $timestamp="";
    //all input values into an array $journal incuding null values as set above
    $journal=compact('timestamp',
            'event_type',
            'member_id',
            'product_id',
            'comment');
   $keyString="";
   $valueString="";
   //builds a sting of keys and values to insert into mysql query
   // eg "'event_id', 'timestamp'" etc. and " '', '', '101' " etc
   foreach($journal as $key=>$value)
       {
        if (!$value==""){
            $keyString .= "$key,";
            $valueString .= "'$value',";
            }
        }
    $keyString=rtrim($keyString, ", ");
    $valueString=rtrim($valueString, ", ");
    // builds entire query string using keys and values and executes sql query
    $queryString= "INSERT INTO `journal`($keyString) VALUES ($valueString)";
   queryMysql($queryString);
 }
 
    // Displays a message as a <div> over the rest of the display window click . 
 function showMessage($messageString){
     $messageString=  stripcslashes($messageString);
     echo <<<_END
 <div id="message" class="message">
   <div class='message_title'> Notice </div>
   $messageString <br>
        <div onclick='toggle_visibility("message")'><input type='button' class='messagebutton' id='messageButton' value='OK' style='text-align: center; z-index: 0' onClick='toggle_visibility("message")'>
 </div></div>
 <script type="text/javascript" language="JavaScript">
document.getElementById('messageButton').focus();
</script>            
_END;
}
 
 function redirect($page){
     echo <<<_END
     <script type="text/javascript">
        window.location.assign("index.php?p=$page");
    </script>
_END;
 }
 
 function echoTable($query, $checkKey=NULL, $noticeLevel=NULL, $warningLevel=NULL, $greenLevel=NULL, $direction=NULL)
{
    $results=queryMysql($query);
    $rows=$results->num_rows;
    $returnString = "";
    if($rows==0) $returnString .= "No Data";
    else {
        $returnString .= "<table class='tables'> <tr>";
        $results->data_seek(0);
        $headers=$results->fetch_array(MYSQLI_ASSOC);
        foreach($headers as $key=>$value){
            $string =  ucfirst(str_replace("_", " ", $key));
            $returnString .= "<th> $string </th>";
        }
        $returnString .= "</tr>";
        for($i=0; $i<$rows; $i++) {
            $results->data_seek($i);
            $row=$results->fetch_array(MYSQLI_ASSOC);
            if($checkKey!=NULL){
                if($direction==1){
                    if(($noticeLevel<$row[$checkKey])&&($row[$checkKey]<$warningLevel)) $returnString .= "<tr class='yellow'>";
                    elseif($row[$checkKey]>$warningLevel) $returnString .= "<tr class='red'>";
                    elseif($row[$checkKey]<$greenLevel) $returnString .= "<tr class='green'>";
                    else $returnString .= "<tr>";
                }
                else{
                    if(($noticeLevel>$row[$checkKey])&&($row[$checkKey]>$warningLevel)) $returnString .= "<tr class='yellow'>";
                    elseif($row[$checkKey]<$warningLevel) $returnString .= "<tr class='red'>";
                    elseif($row[$checkKey]>$greenLevel) $returnString .= "<tr class='green'>";
                    else $returnString .= "<tr>";
                }
            }
            else echo"<tr>";
                foreach($row as $key=>$value){
                    $returnString .= "<td> $value </td>";
                }
                $returnString .= "</tr>";        
        }
        $returnString .= "</table>";
    }
 return $returnString;
}
 
 function generateReportFromQuery($reportTitle, $fileName, $query, $checkKey=NULL, $noticeLevel=NULL, $warningLevel=NULL, $greenLevel=NULL, $direction=NULL){
     $date = date(DATE_FORMAT);
     $unit_name = getUnitName();
     $outputString = "<html>
                        <head>
                            <title>$reportTitle</title>        
                            <link rel='stylesheet' type='text/css' href='../includes/stylerpt.css'>
                        </head>
                        <body>
                            <H1>$reportTitle</H1>
                            <H2> $unit_name  Social Club</H2>
                            <H2> Report Generated : $date </h2>
                            <table class='tables'> <tr>";
    $outputString .= echotable($query,$checkKey,$noticeLevel, $warningLevel, $greenLevel, $direction);
    $outputString .= "</table> <br> END OF REPORT </body></html>";
    $writtenFile= writePDF($fileName, $outputString);
    return $writtenFile;
 }

 function generateReportFromData($reportTitle, $fileName, $data){
    $date = date(DATE_FORMAT);
     $unit_name = getUnitName();
     $outputString = "<html>
                        <head>
                            <title>$reportTitle</title>        
                            <link rel='stylesheet' type='text/css' href='../includes/stylerpt.css'>
                        </head>
                        <body>
                            <H1>$reportTitle</H1>
                            <H2> $unit_name  Social Club</H2>
                            <H2> Report Generated : $date </h2>
                            <table class='tables'> <tr>";
    $outputString .= $data;
    $outputString .= "</table> <br> END OF REPORT </body></html>";
    $writtenFile= writePDF($fileName, $outputString);
    return $writtenFile;
 }
 
 function writePDF($fileName, $HTMLString)
 {
    $date= date(DATE_FORMAT);
    global $saveDir;
    $fullFilename= $saveDir . $date . $fileName;
    $handle = fopen("$fullFilename.html", 'w');
    fwrite($handle , $HTMLString);
    fclose($handle);
    $execString = "xvfb-run -a wkhtmltopdf ". $fullFilename. ".html " . $fullFilename. ".pdf";
    exec($execString,$return);
    if (substr(PHP_OS, 0, 3) != "WIN")  unlink("$fullFilename.html");
    return $date . $fileName;
 }

  ?>