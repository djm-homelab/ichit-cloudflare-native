<?php
include_once "../includes/mbrfunc.php";
if(isset($cleanGET['p'])) $refer = $cleanGET['p'];
if(isset($cleanGET['s'])) $switch = $cleanGET['s'];
/*else 
{
    echo <<<_END
<div class="display">
    Sorry, members cannot be selected without referring page
    <form action="../public/index.php">
        <input type="submit" value="Home">   
    </form>
</div>
_END;
    die();
}
*/
echo "<h2>Select Member:</h2>";
 
if(isset($cleanGET['s'])) $switch = $cleanGET['s'];
if (!isset($switch)) $switch='active';
$memberArray = getMemberArray($switch);
echo "<form action='index.php?p=chit' method='post'>";
foreach($memberArray as &$row)
{
    $memberName = $row['rank_abbrev'] . " " . $row['last_name'] . ", " . $row['first_name'];
    $memberID=$row['m_id'];
    if(isset($cleanGET['s'])) $referURL = '"index.php?p=' . $refer . '&m=' . $memberID . '&s=' . $switch . '"';
    else $referURL = '"index.php?p=' . $refer . '&m=' . $memberID . '"';
    echo "<input type='button' value='$memberName' onclick='window.location.href=$referURL'>";
}
echo "</form>";  