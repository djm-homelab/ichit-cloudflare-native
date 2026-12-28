<?php

/**
 * Created by PhpStorm.
 * User: dmall
 * Date: 12/24/2016
 * Time: 9:58 PM
 */
class product
{
    public $prod_id;
    public $category;
    public $name;
    public $active=0;
    public $stocktaken=0;
    public $stock;
    public $price;

    private $getProduct;
    private $array;
    private $canUpdate = FALSE;
    private $updateString;
    private $productExists;


    public function __construct($prod_id = NULL){
        if ($prod_id==NULL){
            $this->prod_id=NULL;
            $this->category=NULL;
            $this->name=NULL;
            $this->active=0;
            $this->stocktaken=0;
            $this->stock=0;
            $this->price=NULL;
            $this->canUpdate=FALSE;
        }
        else {
            $this->prod_id=$prod_id;
            $this->getProduct = queryMysql("SELECT * FROM item NATURAL JOIN category WHERE prod_id='$prod_id'");
            $this->getProduct->data_seek(0);
            $this->array = $this->getProduct->fetch_array(MYSQLI_ASSOC);
            foreach($this->array as $key=>$value) {
                $this->$key=$value;
            }
            $this->canUpdate=TRUE;
            //$this->price=$this->array['category_price'];
        }
    }

    public function toString() {
        return "Item ID: $this->prod_id Name: $this->name price: $this->price $this->stocktaken $this->active";
    }
    public function create() {
        $this->checkExisting();
        if ($this->productExists==TRUE) {
            showMessage("Product with that name already exists.");
        }
        else {
            $details = array($this->prod_id,
                $this->name,
                $this->category,
                $this->active,
                $this->price,
                $this->stock,
                $this->stocktaken);
            //write new details to database
            $prepareString = 'PREPARE statement FROM "INSERT INTO item VALUES(?,?,?,?,?,?,?)"';
            prepExecMysql($prepareString, $details);
            //return member_id of created member
            $getprod_id = queryMysql("SELECT prod_id FROM item WHERE name='$this->name'");
            $getprod_id->data_seek(0);
            $this->prod_id = $getprod_id->fetch_array(MYSQLI_ASSOC)['prod_id'];
            journal(EVENT_PRODUCT_CREATE, NULL, $this->prod_id, "Product creation successful: $this->name");

            showMessage("Product successfully created:<br> Product ID: $this->prod_id");


        }
    }

    public function checkExisting(){
        $nameCheck = "SELECT * FROM item WHERE name='$this->name'";
        $prod_id_fromName = queryMysql($nameCheck);
        if($prod_id_fromName->num_rows > 0) {
            $this->productExists = TRUE;
            $this->prod_id=$prod_id_fromName->fetch_array(MYSQLI_ASSOC)['prod_id'];
        }
        else {
            $this->productExists = FALSE;
            $this->prod_id=NULL;
        }
    }

    public function modify($showMessage= FALSE, $journal=TRUE){
        if ($this->canUpdate){
            $this->update();
            if($journal) journal(EVENT_PRODUCT_MODIFY, NULL,$this->prod_id,$this->category,"0.00", "Product Modified",NULL);
            if ($showMessage) showMessage("Product Modified");
        }
        else {
            if ($showMessage) showMessage("Product Cannot be updated. <br> Please return home and try again");
        }
    }

    public function update(){
        if ($this->canUpdate){
            $this->updateString = "UPDATE item SET prod_id='$this->prod_id', 
                                            category='$this->category', 
                                            name='$this->name', 
                                            active='$this->active', 
                                            stock='$this->stock', 
                                            stocktaken='$this->stocktaken',
                                            price = '$this->price'
                                            WHERE prod_id='$this->prod_id'";
            $this->result = queryMysql($this->updateString);
        }
    }

    public function purchase($qty){
        $this->stock-= $qty;

        //if($this->stock==0) $this->active=FALSE;

       // if($this->stock==0) $this->active=FALSE;

        $this->modify(FALSE,FALSE);
     }

    public function addstock($qty,$price) {
        $oldstock = $this->stock;
        $this->stock += $qty;
        //queryMysql("UPDATE item SET stock='$this->stock' WHERE prod_id='$this->prod_id'");
        //if previously inactive with zero stock, set to active.
        if ($oldstock < 0 && $this->stock > 0 && !$this->active) $this->active=TRUE;
        //journal(EVENT_STOCK_RESTOCK, NULL,$this->prod_id, $this->category, ($this->category_price*$qty), "QTY: $qty", $qty);
        queryMysql("INSERT INTO restock(prod_id,price,qty) VALUES ('$this->prod_id','$price','$qty')");
        $this->update();
    }

    public function writeoff($qty,$comment) {
        $this->stock -= $qty;
        $this->update();
        journal(EVENT_STOCK_WRITEOFF, NULL,$this->prod_id, "$qty written off: $comment");
    }

    public function updateFromCount($countQty) {
        $discrepancy    = $this->stock - $countQty;
        $value          = $this->price* abs($discrepancy);
        if ($countQty < $this->stock)     $eventCode = EVENT_STOCK_ADJUST_DOWN;
        elseif ($countQty > $this->stock) $eventCode = EVENT_STOCK_ADJUST_UP;
        //if previously inactive with zero stock but count qty > 0, set  product to active.
        if ((($this->stock = 0) || (!$this->active)) && ($countQty > 0)) $this->toggleActive();
        $this->stock = $countQty;
        journal($eventCode, NULL, $this->prod_id, "Count activity completed. Discrepancy of $discrepancy found. New stock level is $this->stock");
        $this->update();

    }

}

