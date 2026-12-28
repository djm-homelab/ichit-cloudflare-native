<?php
$backPage = "index.php?p=maint";
if(isset($cleanGET['s']))
{
    writeSettings($cleanPOST);
    showMessage("Settings Updated");
}
readSettings();

echo "<form action='index.php?p=settings&s=1' method='POST'>";

foreach($settings as $key=>$value)
{
    if($key!="shout")
    {
        echo ucwords(str_replace("_", " ", $key));
        if($key!="unit_name")
        {
            echo "<br><input type='number' name='$key' value='$value'><br>";
        }
        else 
        {
            echo  "<br><input type='text' name='$key' value='$value'><br>";
        }
    }
}
echo "<br><input type='submit' value='Save'></form>";
   
readSettings();
   

