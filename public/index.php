<?php

include "../includes/globalfunc.php";
include "../includes/sqlfunc.php";
include "../classes/member.php";
include "../classes/product.php";
include "../classes/category.php";


readSettings();


global $cleanPOST;
global $cleanGET;
$cleanPOST= sanitiseArray($_POST);
$cleanGET= sanitiseArray($_GET);
echo "<div class='display'>";
if(isset($cleanGET['p'])) {
    $displayPage = $cleanGET['p'];
    switch(substr($displayPage, -3, 3)){
        case "mbr":
            $displayDir = "mbrmaintenance/";
            include "../includes/mbrfunc.php";
            break;
        case "rod":
            $displayDir = "prodmaintenance/";
            include "../includes/prodfunc.php";
            break;
        case "rpt":
            $displayDir = "reports/";
            break;
        case "ock":
            $displayDir = "maintstock/";
            include "../includes/prodfunc.php";
            break;
        case "adm":
            $displayDir = "admin/";
            break;
        default: 
            $displayDir = "";
            break;
    }
    $pageRef = "../views/" . $displayDir . $displayPage . ".php";
    //echo "$pageRef <br>";
    if(file_exists($pageRef)) include $pageRef;
    else {
        include "../views/home.php";
        showMessage("Error: Page does not exist");
    }
    
}
else {
    
    include "../views/home.php";
}
echo "</div>";
include "../views/header.php";
include "../views/footer.php";

?>
<script type="text/javascript">
<!--
    function toggle_visibility(id) {
       var e = document.getElementById(id);
       if(e.style.display == 'block')
          e.style.display = 'none';
       else
          e.style.display = 'block';
    }
//-->
</script>

