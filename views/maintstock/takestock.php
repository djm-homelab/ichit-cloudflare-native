<?php
 if(isset($cleanGET['sub'])) {
     $sub = $cleanGET['sub'];
     $fileString= "../views/maintstock/takestock/" . $sub. ".php";
     if(file_exists($fileString)) {
         include $fileString;            
     }         
    else {
        include "../views/maintstock/takestock/st1.php";
    $backPage = "index.php?p=maintstock";
        
    }
}
 else {
     $backPage = "index.php?p=maintstock";
     include "../views/maintstock/takestock/st1.php";
 }
 