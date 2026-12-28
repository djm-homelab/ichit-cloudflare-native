<?php
$backPage = "index.php?p=maintmbr";
include "../includes/mbrfunc.php";
if(isset($cleanGET['c']))
{
    $memberArray= getMemberArray("all");
    foreach($memberArray as $member)
    {
        $memberObject = new member($member['m_id']);
        if($memberObject->ara) {
            $memberObject->balance +=$settings['subs_amount'];
            $memberObject->update();
            journal(EVENT_ADD_SUBS, $memberObject->m_id, NULL, "Subs");
        }
        unset($member);
        
    }
    showMessage("$" + $settings['subs_amount'] + " subs applied to all full time members.");
    if(isset($cleanGET['r']))
    {
        redirect("balrpt&f=m");
    }
    //showMessage("Subs Added");
    //else redirect("home");
}
$tempEventHolder= EVENT_ADD_SUBS;
$journal=queryMysql("SELECT * FROM journal WHERE event_type='$tempEventHolder'");
$lastEntry=$journal->num_rows;
$journal->data_seek($lastEntry);
$entry=$journal->fetch_array(MYSQLI_ASSOC);
$lastSubsDate=$entry['timestamp'];
?>

<h2>Fortnightly Subs</h2>
This will add $<?=$settings['subs_amount']?> to everyone's account for Fortnightly Subs.<br>Click yes below to confirm and return to the main menu.

<br> <B>Subs last deducted:<br> <?php echo $lastSubsDate?> </b><br>

<input type='button' value='Yes, I want to do this' onclick='window.location.href="index.php?p=addsub&c=1"'>
<input type='button' value='Yes and view balances' onclick='window.location.href="index.php?p=addsub&c=1&r=1"'>

<input type='button' value="Whoops! No!" onclick='window.location.href="index.php?p=home"'>
