<?php
$backPage = "index.php?p=reports";
$unit_name = getUnitName();
/* 
 * Generate Fortnightly bills 
 * - Checks MySQL to find last date bills were released
 * - Generates member balances report - containing member balances and transaction details for each member.
 * - Steps through all members and builds a table listing all transactions since the last bill - PDF - 1 for all members.
 */
include "../includes/mbrfunc.php";

$lastBillDate = getLastBillDate(); 
echo "Bills last issued at: " . $lastBillDate;
//echo "<input type='submit' value='Generate New Bills' onclick='window.location.href=\"index.php?p=bills&g=t\"'";

if(isset($cleanGET['g'])) 
{
    echo "<br> <h2>Generating Report...</h2> <br> Please wait...";
    generate();
    
    echo "<br>Operation Complete";
}
else echo "<input type='submit' value='Generate New Bills' onclick='window.location.href=\"index.php?p=bills&g=t\"'";

/********************************************************************************
 *Function declarations for functions which affect Database                    *
 ********************************************************************************/
function generate()
        // Generates reports. No return value
        // Acts on states 
{
    global $lastBillDate;
    $date=date(DATE_RFC850);
    $balancesTable = \generateBalancesTable();
    $memberTransactions = \generateAllMemberTransactions($lastBillDate); 
    
    journal(EVENT_GENERATE_BILLS, NULL, NULL, NULL);
    carryOverBalances();

    $titleString = "<html>
                        <head>
                            <title> $unit_name BAR BILLS: $date </title>        
                            <link rel='stylesheet' type='text/css' href='../includes/stylerpt.css'>
                        </head>
                        <body>";
    
    $shortReportData = $titleString . $balancesTable;
    $longReportData = $titleString . $balancesTable . $memberTransactions;
    $shortReport = writePDF("_bills_short", $shortReportData);
    $longReport = writePDF("_bills_full", $longReportData);
   // echo $shortReportData;          //--For testing - echoes contents of generated reports to window
    //echo $longReportData;           //-- For Testing
    showMessage("Files Generated: <br> $shortReport , <br> $longReport");      
}

function carryOverBalances()
    //acts on all members
    // generates record in journal showing balance at time last bills were issued.
    // shows as first entry on next bill
{
    $memberArray = getmemberArray("All");
    foreach ($memberArray as $member) 
        {
        extract($member);
        memberBalanceSnapshot($m_id, $balance);
        }
}

function memberBalanceSnapshot($member_id, $balance)
        // takes member id and balance and writes single line to journal showing balance at last bill.
        // pretty self explanatory
{
    journal(EVENT_BALANCE_SNAPSHOT, $member_id, NULL, "Balance at bill: $balance");
}

/***************************************************************************************
 * Function declarations for functions which read data from database and return values *
 ***************************************************************************************/
function getLastBillDate()
    //  queries MySQL and gets all journal entries of type 600 - Generate bills
    // orders in reverse time order
    // gets timestamp of most recent bill issue
    // allows for lookup of members transactions since last bill.
{
    $eventType = EVENT_GENERATE_BILLS;
    $journalQuery=queryMysql("SELECT * FROM `journal` WHERE `event_type` = \"$eventType\" ORDER BY `journal`.`timestamp`  DESC");
    $journalQuery->data_seek(0);
    $lastDateRow=$journalQuery->fetch_array(MYSQLI_ASSOC);
    $lastBillDate=$lastDateRow['timestamp']; 
    return $lastBillDate;
}

function generateBalancesTable()
    //returns string (of html)
    //generates table of member balances
    // formats as html <table> for exporting to printPDF
{
    global $settings;
    $date=date(DATE_RFC850);
    $tableString = "<H2> Account Balances </H2>
                    <H2> $unit_name Social Club </H2>
                    <H2> $date </h2>";

    $queryString= "SELECT rank_abbrev, last_name, first_name, balance "
        ."FROM members "
        ."NATURAL JOIN rank "
        ."ORDER BY rank_id DESC, last_name ASC";
    $checkKey="balance";
        $noticeLevel=$settings['member_notice'];
        $warningLevel=$settings['member_warning'];
        $greenLevel=$settings['member_green'];
        $direction = 1;
    $tableString .= echotable($queryString, $checkKey, $noticeLevel, $warningLevel, $greenLevel, $direction);
    return $tableString;
}

/*
function generateIndividualTransactions($member_id, $lastBillDate)
        //Takes a member ID and timestamp and returns all transactions from that member after the given timestamp.
        // Timestamp should be the return value from getLastBillsDate IOT build date from billing period.
        // Returns HTML formatted table of member transactions.
{
    $memberQuery = "SELECT event_types.event_description, members.last_name, products.product_name, journal.timestamp, journal.value, journal.comment  FROM journal "
        . "LEFT JOIN event_types ON journal.event_type=event_types.event_type "
        . "LEFT JOIN members ON journal.member_id=members.member_id "
        . "LEFT JOIN products ON journal.product_id=products.product_id "
        . "WHERE journal.member_id = \"$member_id\" AND journal.timestamp >= \"$lastBillDate\"";
    $returnString = echoTable($memberQuery);
    $member = new member($member_id);
    $balance = $member->balance;
    return $returnString;
}
*/

function generateAllMemberTransactions($lastBillDate)
    // 1. Queries MySQL and returns an array of all current members
    // 2. Steps through all members and calls generateIndividualTransactions on them.
    // 3. Concatenates all individual transaction tables with spacing and member details between members
    // 4. Returns html for document. 
{
    $memberTransactionHTML = "<H2> Individual Member Transaction Details </h2><br>";
    $memberArray = getmemberArray("All");
    $currtime = date("Y-m-d H:i:s");
    foreach ($memberArray as $member)
        {
        extract($member);
        $memberObj = new member($m_id);
           // $memberTransactionHTML .= "<h3> $memberObj->nameString </h3>";
        $memberTransactionHTML .= $memberObj->getReport($lastBillDate,$currtime);
            $memberTransactionHTML.= "<hr><br>";
        }

    return $memberTransactionHTML;
}
