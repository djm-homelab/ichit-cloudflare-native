<?php
function getMember($m_id){
    $getMember = queryMysql("SELECT * FROM members NATURAL JOIN rank WHERE m_id='$m_id'");
    $getMember->data_seek(0);
    return $getMember->fetch_array(MYSQLI_ASSOC);
}

function listRank($select = "") {
    $ranklist=queryMysql("SELECT * FROM rank ORDER BY rank_id DESC");
    $rows = $ranklist->num_rows;
    for($i=0; $i < $rows; $i++) {
        $ranklist->data_seek($i);
        $rank_current=$ranklist->fetch_array(MYSQLI_ASSOC);
        extract($rank_current);
        if ($rank_id === $select) {
        echo "<option value='$rank_id' selected>$rank_id - $rank_abbrev - $rank_full</option>";
        }
        else echo "<option value='$rank_id' >$rank_id $rank_abbrev - $rank_full</option>";
    }        
}



function getMemberArray($switch = "active"){
    switch($switch){
        case "all":
             $memberObject = queryMysql("SELECT * FROM members NATURAL JOIN rank
                                    ORDER BY rank.rank_id DESC, members.last_name ASC");
            break;
        case "active":
            $memberObject = queryMysql("SELECT * FROM members NATURAL JOIN rank
                    WHERE active=TRUE ORDER BY rank.rank_id DESC, members.last_name ASC");
            break;
        case "inactive": 
            $memberObject = queryMysql("SELECT * FROM members NATURAL JOIN rank
                    WHERE active=FALSE ORDER BY rank.rank_id DESC, members.last_name ASC");
            break;
        default:
            $memberObject = queryMysql("SELECT * FROM members NATURAL JOIN rank
                    WHERE active=TRUE ORDER BY rank.rank_id DESC, members.last_name ASC");
            break;
    } 
    $memberArray = array();
    $rows = $memberObject->num_rows;
    for($i=0; $i<$rows; ++$i)
    {
        $memberObject->data_seek($i);
        $row = $memberObject->fetch_array(MYSQLI_ASSOC);
        array_push($memberArray, $row);
    }
    return $memberArray;
}

function echoMemberDropdown() {
    echo "<select name='m'>";
    $memberArray=getMemberArray("active");
    foreach($memberArray as &$row) {
        $memberName = $row['rank_abbreviation'] . " " . $row['last_name'] . ", " . $row['first_name'];
        $memberID=$row['m_id'];
        echo "<option value='$memberID'>$memberName </option>";
    }
    echo "</select>";
}

function listMembersByRank($refer,$active=TRUE) {
    $ranks = queryMysql("SELECT * FROM rank ORDER BY  rank_id DESC");
    for($i = 0; $i < $ranks->num_rows; $i++){
        //get current rank and explode into variables
        $ranks->data_seek($i);
        extract($ranks->fetch_assoc());
        //echo label button and div
        $membersQuery = "SELECT * FROM members WHERE rank_id = $rank_id";
        $membersQuery .= $active ? " AND active = 1" : "";
        $membersQuery .= " ORDER BY last_name, first_name";
        $members = queryMysql($membersQuery);
        if($members->num_rows != 0) {
            echo "<input type='button' value='$rank_full' class='prod_cat_title' onclick='toggle_visibility(\"$rank_abbrev\")'>";
            echo "<div id='$rank_abbrev' class='prod_cat_list'>";
            //foreach goes here for members
            for($j=0;$j<$members->num_rows; $j++){
                $members->data_seek($j);
                extract($members->fetch_assoc());
                //FIXME update this
                $member = new member($m_id);
                $referURL = '"index.php?p=' . $refer . '&m=' . $m_id . '"';
                echo "<input type='button' value='$member->nameString' onclick='window.location.href=$referURL'>";
            }
            echo "</div>";
        }
    }

}