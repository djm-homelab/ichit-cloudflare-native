<?php
if (!isset($cleanGET['m']))
{
    $backPage = "index.php?p=maintmbr";
    include "../views/mbrmaintenance/selectmbr.php";
}
 else
 {
     $backPage = "index.php?p=addamt";
     $member= new member($cleanGET['m']);
     if(isset($cleanPOST['amt']))
     {
         extract($cleanPOST);
         $member->balance += $amt;
         $member->update();
         $journalComment = "$$amt added to bill: $comment";
         journal(EVENT_ADD_OTHER_TO_BILL, $member->m_id, NULL, $journalComment);
         showMessage("$journalComment");
     }


     echo "<h3> $member->nameString</h3>";
     echo "Current Balance: $member->balance";
     echo "<form action='index.php?p=addamt&m=$member->m_id' Method='POST'>";
     echo "Enter amount to add:";
     echo "<input type='number' name='amt' step='.01'>";
     echo "<br>Comment/Reason";
     echo "<input type='text' name='comment'>";
     echo "<input type='submit' class='submit' value='Submit'>";
     

     
 }
 


