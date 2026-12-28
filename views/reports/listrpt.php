<?php
$backPage = "index.php?p=reports";
if($cleanGET['pr']==0) echo "<h3> Review reports </h3><br>";
elseif($cleanGET['pr']==1) echo "<h3> Select report for printing </h3><br>";
echo "<p>File name convention: <br> YYMMDD_hhmm_report name </p>";
$listFiles = scandir($saveDir);
//echo $saveDir;


    foreach ($listFiles as $file) 
    {
        if(!($file=="."||$file==".."))
        {
            //if(substr($file, -4, 4)==".pdf")
           // {
                if($cleanGET['pr']==0) echo "<a href='/../_reports/$file' download> $file </a><br>";
                elseif($cleanGET['pr']==1)
                {
                    $linkString= "window.location.href=\"index.php?p=printrpt&f=$file\"'";
                    echo "<input type='button' value='$file' onclick='$linkString'>";                
                }  
            //}
            
            
        }
    }

