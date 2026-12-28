
<?php
/**
 * Created by PhpStorm.
 * User: danny
 * Date: 1/25/2017
 * Time: 9:43 PM
 */
$backPage = "index.php?p=maint";
echo "<H2>Check for Updates</H2>";

if(isset($cleanGET['c'])) {
    echo "Result: <p>";
    $changeDir = "cd /var/www/html/ichit/ichit";
    chdir($changeDir);
    $returnString = system('sudo git stash & sudo git pull');
    //showMessage($returnString);
}

?>

<p> </p>
Ensure your server is physically connected to an internet enabled router before checking for updates.

<input type='button' value='Check for and install updates' onclick='window.location.href="index.php?p=update&c=1"'>

