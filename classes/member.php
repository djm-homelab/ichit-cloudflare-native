<?php

/**
 * Created by PhpStorm.
 * User: dmall
 * Date: 12/24/2016
 * Time: 9:57 PM
 */
class member {

    public $m_id;
    public $rank_id;
    public $last_name;
    public $first_name;
    public $balance;
    public $active;
    public $rank_abbrev;
    public $nameString;
    public $ara;

    private $canUpdate = FALSE;
    private $updateString;
    private $getMember;
    private $array = array();
    private $result;
    private $details = array();



    function __construct($m_id = NULL) {

        //When no member ID specified populates empty properties. For creation of blank member i.e. new member creation.
        //sets all properties as null
        if ($m_id==NULL){
            $this->m_id=NULL;
            $this->rank_id=NULL;
            $this->last_name=NULL;
            $this->first_name=NULL;
            $this->balance=NULL;
            $this->active=NULL;
            $this->ara=NULL;
        }
        //if member_id is supplied, look up member from database and fill all properties.
        else {
            $this->m_id=$m_id;
            $this->getMember = queryMysql("SELECT * FROM members "
                . "NATURAL JOIN rank "
                . " WHERE m_id='$this->m_id'");
            $this->getMember->data_seek(0);
            $this->array = $this->getMember->fetch_array(MYSQLI_ASSOC);
            foreach($this->array as $key=>$value) {
                $this->$key=$value;
            }
            $this->canUpdate=TRUE;
            $this->nameString = "$this->rank_abbrev $this->first_name $this->last_name";
        }
    }

    public function update() {
        $this->updateString = "UPDATE members SET rank_id='$this->rank_id', 
                                            last_name='$this->last_name', 
                                            first_name='$this->first_name', 
                                            balance='$this->balance', 
                                            active='$this->active', 
                                            ara='$this->ara' 
                                            WHERE m_id='$this->m_id'";
        $this->result = queryMysql($this->updateString);
    }

    function changeDetails(){
        $this->update();
        journal(EVENT_MEMBER_MODIFY, $this->m_id,NULL,"Member details updated" );
        showMessage("Member details updated");
    }
    //Writes new member details to database.
    //Does not explicitly return a value but populates member_id from DB into
    // this->member_id
    function create(){
        if ($this->nameExists()) {
            showMessage("Member already exists. Try again");
        }
        else {
            if (!(isset($this->first_name,
                $this->last_name,
                $this->rank_id))) {
                showMessage("Details incomplete for member creation. <br> Please try again");
            }
            else {
                $this->m_id="NULL";
                $this->balance="0.0";
                $this->active = TRUE;
                //array_push($member, $member_id, $balance, $active);
                $this->details = array("m_id" => $this->m_id,
                    "last_name" => $this->last_name,
                    "first_name" => $this->first_name,
                    "rank_id" => $this->rank_id,
                    "ara" => $this->ara,
                    "active" => $this->active,
                    "balance" => $this->balance);
                //print_r($this->details);
                //write new details to database
                $this->prepareString = 'PREPARE statement FROM "INSERT INTO members VALUES(?,?,?,?,?,?,?)"';
                prepExecMysql($this->prepareString, $this->details);
                //return member_id of created member
                $this->getMember = queryMysql("SELECT m_id FROM `members` WHERE first_name='$this->first_name' AND last_name='$this->last_name'");
                $this->getMember->data_seek(0);
                $this->m_id = $this->getMember->fetch_assoc()["m_id"];
                $rankquery = queryMysql("Select rank_abbrev from rank where rank_id = '$this->rank_id'");
                $rankquery->data_seek(0);
                $this->rank_abbrev = $rankquery->fetch_array()[0];
                $this->nameString = "$this->rank_abbrev $this->last_name, $this->first_name";
                journal(EVENT_MEMBER_CREATE, $this->m_id, NULL, "Member created: $this->nameString");
                showMessage("Member successfully created. ID: $this->m_id");
            }
        }
    }

    private function nameExists(){
        //check username against current records
        $this->member_id_fromName = queryMysql("SELECT * FROM members WHERE first_name='$this->first_name' AND last_name='$this->last_name'");
         return ($this->member_id_fromName->num_rows > 0);
    }

    public function toggleActive(){
        $this->active = !($this->active);
        $this->update();
    }

    public function chit($product_id){
        $product = new product($product_id);
        $product->purchase(1);

        $this->balance += $product->price;
        queryMysql("UPDATE members SET balance='$this->balance' WHERE m_id='$this->m_id'");
        queryMysql("INSERT INTO purchase(prod_id, m_id) VALUES ('$product_id', '$this->m_id')");
        //journal(EVENT_FINANCE_CHIT_SALE, $this->m_id, $product->product_id, $product->category_id, $product->category_price, NULL, 1);
        $undoString = "<br> <input type='button' class='messagebutton' value='Oops!' onclick='window.location.href=\"index.php?p=chit&m=$this->m_id&pr=$product_id&u=1\"'> <br> ";
        showMessage("$product->name purchased<br>Current Balance: $$this->balance $undoString");
    }
    public function unchit($product_id){
        $product = new product($product_id);
        $product->purchase(-1);

        $this->balance -= $product->price;
        queryMysql("UPDATE members SET balance='$this->balance' WHERE m_id='$this->m_id'");
        //queryMysql("INSERT INTO purchase(prod_id, m_id) VALUES ('$product_id', '$this->m_id')");
        journal(EVENT_UNCHIT, $this->m_id, $product->prod_id, "Product Unchitted");
        showMessage("Purchase of $product->name undone. <br>Current Balance: $$this->balance");
    }

    public function pay($amount,$paymentType,$comment){
        $this->balance -= $amount;
        $this->update();
        switch($paymentType){
            case 0:
                $typestring= "Cash";
                break;
            case 1:
                $typestring= "EFT";
                break;
            case 2:
                $typestring="recredit";
                break;
        }
        queryMysql("INSERT INTO payment(m_id, amount, method) VALUES ('$this->m_id', '$amount', '$typestring')");
        showMessage("Member payment recorded, Current Balance: $$this->balance");
    }

    public function getReport($fromDate,$toDate) {
        $query_array = array();
        $query_array['Purchase History'] =  "SELECT name, dtg FROM purchase LEFT JOIN item ON purchase.prod_id = item.prod_id WHERE m_id=$this->m_id ";
        $query_array['Payment History'] =  "SELECT dtg, amount, method FROM payment WHERE m_id=$this->m_id ";
        $query_array['Administrative Journal'] = "SELECT timestamp, event_description, product_name, comment from journal_member WHERE journal_member.member_id=$this->m_id ";
        $returnData =  "<b>Journal for $this->nameString</b>
                        <p> Between $fromDate - $toDate </p>";
        foreach ($query_array as $subtitle=>$query) {
            $returnData .= "<p>";
            $returnData .= "<b>$subtitle:</b>";
            $returnData .= "<p>";
            $timestamptype = $subtitle == 'Administrative Journal' ? "timestamp" : "dtg";
            $query .= "AND $timestamptype BETWEEN '$fromDate' and '$toDate'";
            $returnData .= echoTable($query);
        }
        return $returnData;
    }

}
