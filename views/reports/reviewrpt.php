<h3>Review Journal</h3>

<script type="text/javascript" language="JavaScript">
    function updateList() {
     for(var i = 1; i<4; i++) {
         var div = document.getElementById('d' + i);
         var list = document.getElementById('list' + i);
         div.style.display = "none";
         list.setAttribute('disabled','true');
     }
     var parent = document.getElementById('l1');
     var activelist = parent.options[parent.selectedIndex].getAttribute('value');
        //document.write(activelist);
        var div = document.getElementById('d'+activelist);
    var list = document.getElementById('list'+activelist);
    div.style.display="block";
    list.removeAttribute("disabled");
      //  var parent = document.getElementById('l1');
       // var child = document.getElementById('l2');
        //var price = c.options[c.selectedIndex].getAttribute('data-price');
        //p.setAttribute('value',price);
    }
</script>

<?php
$backPage = "index.php?p=reports";
include '../includes/mbrfunc.php';
include '../includes/prodfunc.php';
$date=date('Y-m-d');
$weekAgo = date('Y-m-d', strtotime("-2 Week"));

//level 1 filter - selects which filter is to be applied. event type(1)/member(2)/product(3)
//level 2 filter - lists all of each type specified at level 1.

//if checks to see that level 1 filter has not already been set and if not, displays menu option.   


  $backPage = "index.php?p=reports";  
    echo <<<_END
   <form id='review' action='index.php?p=journalrpt' method='POST'>
   <p>From date:<input type='date' name='fromDate' value='$weekAgo'></p>
   <p>To date: <input type='date' name='toDate' value='$date'></p>
   <p>Review By: 
   <select name='l1' id='l1' onchange='updateList()'>
        <option value='1'>Event Type</option>
        <option value='2'>Member</option>
        <option value='3'>Product</option>
   </select>
   
    <div id='d1' >
      Event Type:  
    <select name='l2' id='list1'>

_END;
    listEventTypes();
    echo  "</select></div> "
      . "<div id='d2' style='display:none'> Member: <select name='l2' id='list2' disabled>";
    listMembers();
    echo  "</select></div> "
        . "<div id='d3'style='display:none'> Product: <select name='l2' id='list3' disabled>";
    listproducts();
    echo  "</select></div><input type='submit' value='GO'></form> ";






//-------------------------------------------------------------------------------------------
/* Pretty sure this code is all redundant but I'm leaving it because my brain is fried.
//-------------------------------------------------------------------------------------------
//if level 1 filter has been set, display options based on selection at level 1.
else { //level 1 filter has been set
    $l1=$cleanPOST['l1'];               //reads from post
    echo "<form id='review' action='index.php?p=journalrpt' method='POST'>"
    . "<input type='hidden' name='l1' value='$l1'>";
    if (!isset($cleanPOST['l2'])){ //checks that level 2 filter has not been set.
        $backPage = "index.php?p=reviewrpt";
        echo "<select name='l2'>";
        switch($cleanPOST['l1']){ 
            case 1:
                //filter by event type
               listEventTypes();
                
                break;
            case 2:
                //filter by member

            case 3:
                //filter by product
                listproducts();
                break;
            default:
                break;
        }
        //default fields of to and from date are 2 weeks ago and today
        $date=date('Y-m-d');
        $weekAgo = date('Y-m-d', strtotime("-2 Week"));
        
        echo "</select>"
        ."<p>From date:<input type='date' name='fromDate' value='$weekAgo'></p>"
        . "<p>To date: <input type='date' name='toDate' value='$date'></p>"
        . "<input type='submit' value='GO'></form>";
    }
}    */

function listEventTypes(){
    $events=queryMysql("SELECT * FROM event_types");
    $rows=$events->num_rows;
    for($i=0; $i<$rows; $i++){
        $events->data_seek($i);
        $event=$events->fetch_array(MYSQLI_ASSOC);
        extract($event);
        echo "<option value='$event_type'> $event_description </option>";
    }

function listMembers() {
    $memberArray=getMemberArray("all");
    foreach($memberArray as &$row) {
        $memberName = $row['rank_abbreviation'] . " " . $row['last_name'] . ", " . $row['first_name'];
        $m_id=$row['m_id'];
        echo "<option value='$m_id'>$memberName </option>";
    }
}
}
