<?php
$backPage = "index.php?p=maintmbr";
if(isset($cleanGET['m'])){
    $member =  getMember($cleanGET['m']);
    extract($member);

    if(!isset($cleanPOST['confirmed'])){
        if (!round($balance)==0){
            echo    "Member balance is not zero. <br> 
                    Member cannot be deleted.<br>
                    Please settle account before deleting.";
            $allowDelete = FALSE;
            echoForm($member);
        }
        else {
            echo    "Confirm Deletion: <br>
                    Member ID: $m_id ";
            $allowDelete = TRUE;
            echoForm($member);
        }
    }
    else {
        queryMysql("DELETE FROM members WHERE m_id='$m_id'");
        journal(EVENT_MEMBER_DELETE,$m_id,NULL,"Member Deleted: $member->namestring ");
        showMessage("Member Deleted");
        redirect("maintmbr");
        }
}
else {
    $switch = "all";
    include "selectmbr.php";
}



   
function echoForm($member){
   extract($member);
    echo <<<_END
<form action ="index.php?p=delmbr&m=$m_id" method="POST">
    <p>Rank:
        <select disabled name="rank_id">
_END;
            listRank($rank_id);  
        echo <<<_END
            </select>
    </p>
    <p>
        First Name:
        <input type="text" name="first_name" value="$first_name" disabled>
    </p>
    <p>
        Last Name:
        <input type="text" name="last_name" value="$last_name" disabled>
    </p>
    <p>
        Balance: 
        <input type="text" name="balance" value="$$balance" disabled>
    </p>
        <input type="hidden" name="confirmed" value="1">
    <p>
    <br><hr>
_END;
    global $allowDelete;
    if($allowDelete==TRUE) echo '<input type="submit" value="Delete Member">';
    echo "<input type='button' value='Go back' onclick='window.location.href=\"index.php?p=mbrmaint\"'></form>";
}
 
 