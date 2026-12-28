<!--//home.php - main menu-->
<?php if($db_database == 'ichit_sandpit')
    echo "<H3> CURRENTLY IN TESTING MODE <p> NO CHANGES WILL PROPAGATE TO PRODUCTION DATABASE</H3>";
?>

<input type='button' value='Chit Up' onclick='window.location.href="index.php?p=chit&r=chit"'>


<?php
$shoutBalance=$settings['shout'];
$result = queryMysql("Select min(price) from item")->fetch_array()[0];
if($shoutBalance > $result && $shoutBalance != 0)
{
    echo "<input type='button' value='Free Drinks Here!' onclick='window.location.href=\"index.php?p=shout\"'>";
}
else
{
    echo "<input type='button' value='Put Money Over' onclick='window.location.href=\"index.php?p=shout\"'>";

}
?>

<input type='button' value='Maintenance' style="margin-top:150" onclick='window.location.href="index.php?p=maint"'>