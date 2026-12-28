<?php
//include "../includes/mbrfunc.php";
//checks that member has been selected
$backPage = "index.php?p=maintmbr";
if(isset($cleanGET['m']))
{
    $member=new member($cleanGET['m']); //creates member object from database
    if(isset($cleanPOST['rank_id'])) //checks that form has been submitted
    {
        //write new details from form to member object
        foreach ($cleanPOST as $key=>$value)
        {
            $member->$key=$value;                
        }
        if(isset($cleanPOST['ara']))
        {
            $member->ara=TRUE;
            $araChecked='checked';
        }
        else
        {
            $member->ara=FALSE;
            $araChecked='False';
        }
        if(isset($cleanPOST['active']))
        {
            $member->active=TRUE;
            $activeChecked='checked';
        }
        else
        {
            $member->active=FALSE;
            $activeChecked='False';
        }
       
        $member->update();
        showMessage("Member details updated");
    }    
        $araChecked="";
        if($member->ara)
        {
            $araChecked="checked";
        }
    $activeChecked="";
    if($member->active)
    {
        $activeChecked="checked";
    }
    include "modmbrform.php";
}
else {
    $switch = "all";
    include "selectmbr.php";
}
?>

