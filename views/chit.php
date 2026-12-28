<?php
include_once "../includes/mbrfunc.php";
include_once "../includes/prodfunc.php";
$backPage = "index.php";
echo "<H2> Chit up </H2>";
if (!isset($cleanGET['m'])){
    echo "<p><input type='button' value='Cash Sale' onclick='window.location.href=\"index.php?p=cashsale\"'> </p> <p> <H3> OR... </H3></p><H2> Select Member</H2>";
    listMembersByRank('chit',TRUE);
    ///include "../views/mbrmaintenance/selectmbr.php";
    $backPage = "index.php";
}
else{
    $backPage = "index.php?p=chit&r=chit";
    $m_id = $cleanGET['m'];
    $member = new member($m_id);
    if(isset($cleanGET['pr'])){
        if(isset($cleanGET['u'])) {
          $prod_id= $cleanGET['pr'];
          $member->unchit($prod_id);
        }
        else {
        $prod_id= $cleanGET['pr'];
        $member->chit($prod_id);
        }
    }  
    else $prod_id=NULL;
    echo "<h2> $member->nameString </h2>";
    if($member->balance>$settings['member_warning'])
    {
        echo "<span style='background-color: #FF8080;'>";        
    }
    elseif(($settings['member_warning']>$member->balance)&&($member->balance>$settings['member_notice']))
    {
        echo "<span style='background-color: #FFFF80;'>";
    }
    else echo "<span>";
    echo "Current Balance: $member->balance </h3></span>";
    listProductsByCategories($m_id, $prod_id);
    
    
}

function listProductsByCategories($m_id, $selectedproduct = NULL){
    $catlist=queryMysql("SELECT * FROM category");
    $rows = $catlist->num_rows;
    for($i=0; $i < $rows; $i++) {
        $catlist->data_seek($i);
        $category_current=$catlist->fetch_array(MYSQLI_ASSOC);
        extract($category_current);
        //echo "<a id='$cat_id'>";

        //echo "<br><p>$cat_name";
        //$prodlist = queryMysql("SELECT * FROM item WHERE category='$cat_id' and active='1'");

        $prodlist = queryMysql("SELECT * FROM item WHERE category=\"$cat_id\" and active='1'");
        if(!$prodlist->num_rows==0) {
            //echo "<div class='prod_cat_title' onclick='toggle_visibility(\"$category_name\")'> $category_name - $$category_price </div>";
            echo "<input type ='button' class='prod_cat_title' value =\"$cat_name\" onclick='toggle_visibility(\"$cat_name\")'>";
            echo "<div id='$cat_name' class='prod_cat_list'>";

            $rowsj = $prodlist->num_rows;
            for ($j = 0; $j < $rowsj; $j++) {
                $prodlist->data_seek($j);
                $product_current = $prodlist->fetch_assoc();
                extract($product_current);
                if ($selectedproduct == $prod_id) {
                    echo "<input type='button' value=\"$name - $$price\" onclick='window.location.href=\"index.php?p=chit&m=$m_id&pr=$prod_id\"'>";
                } else {
                    echo "<input type='button' value=\"$name - $$price \" onclick='window.location.href=\"index.php?p=chit&m=$m_id&pr=$prod_id\"'>";

                }

            }
            echo "</div>";
        }
        echo "<br></p>";
        }
}