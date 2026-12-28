<?php
$backPage = "index.php?p=maintmbr";

if(isset($cleanPOST['rank_id'])) {

    if ((!$cleanPOST['first_name']=="")&&   
        (!$cleanPOST['last_name']==""))
    {
    
        $member=new member(); 
        foreach($cleanPOST as $key=>$value) {
            $member->$key=$value;
        }
        $member->ara=isset($cleanPOST['ara']);
        $member->create();
    }

else {
    //showMessage("Input missing. <br> Please Try Again");
   }
}
    ?>
<H1>New Member</H1>
<form id="createMember" action ="index.php?p=crembr" method="POST">
    <p>Rank:
        <select name="rank_id">
            <?php listRank(); ?>  
        </select>
    </p>
    <p>
        Last Name:
        <input type="text" name="last_name">
    </p>
    <p>
        First Name:
        <input type="text" name="first_name">
    </p>
    <p>
        ARA:
        <input type="checkbox" name="ara">
    </p>
    <input type="submit" value="Create Member">
</form>

