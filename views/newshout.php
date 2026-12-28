<?php
$backPage = "index.php";
if((isset($cleanGET['m']))&&isset($cleanGET['amt']))
{
    $amount=$cleanGET['amt'];
    $member=new member($cleanGET['m']);
    $member->balance += $amount;
    $member->update();
    $settings['shout'] += $amount;
    writeSettings($settings);
    journal(EVENT_MONEY_OVER, $member->m_id,   NULL, "$$amount over the bar!");
    redirect("home");
}

?>


<H2>Put some money over!</h2>
<form action='index.php?' method='GET'>
    Select Member
    <input type='hidden' name='p' value='newshout'>
           <?php 
        include "../includes/mbrfunc.php";
           echoMemberDropdown();
                ?>
        <p>Amount to Shout:
        
        <input type="number" name="amt">
    <input type="submit" value="Shout!">
</form>