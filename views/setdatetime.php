<?php
$backPage = "index.php?p=maint";
if(isset($cleanGET['s'])) 
{
    $date=$cleanPOST['date'];
    //echo $date . "<br>";
    $time=$cleanPOST['time'];
    $formatDate= date("Y-m-d", strtotime($date));
    $dateTimeString = $date . " " . $time . " AEST";
    //set date and time

    $execString = "sudo date -s \"$dateTimeString\" ";

    $return = exec($execString);
    echo $execString;
    $returnMessage = "System time set to: <br>" . $return[0];

    //sync server realtime clock to local clock
    exec("sudo hwclock -w --localtime");
    showMessage($returnMessage);



     //debug information to return user and permission information.
    /*
    echo "user details of current webservice:<br>";
    exec("whoami", $who);
    print_r($who);
    echo "user permissions for sudo:<br>";
    //exec("sudo -l", $sudo);
    //exec("sudo -l")
    print_r($sudo);

     don't forget to sudovisudo and add the following:
     root All...etc (already there)
     www-data (or whatever whoami returns) ALL=(ALL:ALL) NOPASSWD: /bin/date (or location to date [could be /usr/bin/date])
    */
}


$currentDate = [date("d"), date("m"), date("y")];
$currentTime = [date("h"), date("i")];        
$date= date("Y-m-d");
$time = date("H:i:s");


echo "<h3>Set Current Global System Date/Time</h3>";

echo "<form name='dateset' action='index.php?p=setdatetime&s=s' method='POST'>"
    ."  <input type='date' name='date' value='$date'>"
    ."  <input type ='time' name='time' value='$time'>"
    ."  <input type='submit' name='submit' value='Submit'>"

    ."</form>";
echo date_default_timezone_get();
        
