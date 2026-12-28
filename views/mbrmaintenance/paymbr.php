<H2> Record Payment </H2>
<?php


if(isset($cleanGET['m'])){
    $backPage = "index.php?p=paymbr";
    $member=new member(sanitise($cleanGET['m']));
    if(isset($cleanPOST['amount'])){
        extract($cleanPOST);
        $member->pay($amount,$paymentType,$comment);           
    }
    $form = '<h3>'. $member->nameString .'</h3>
<p>
    Current Balance: $'. $member->balance . 
'</p>
<form id="recordPayment" action ="index.php?p=paymbr&m='.$member->m_id.'&s=1" method="POST">
    <p>
        Payment Amount:
        <input type="text" name="amount">
    </p>
    <p>
        Payment Type: 
        <select name="paymentType">
        <option value="0">Cash</option>
        <option value="1">EFT/Direct Deposit</option>
        <option value="2">Re-credit</option>
        </select>
    </p>
    <p>
        Comment:
        <input type="text" name="comment">
    </p>
    <input type="submit" class="submit" value="Record Payment">
</form>';
    echo $form;
    
    }

else {
    $backPage = "index.php?p=maintmbr";
    include "selectmbr.php";
}