<?php

/**
 * Created by PhpStorm.
 * User: dmall
 * Date: 12/24/2016
 * Time: 9:57 PM
 */
class category
{

    private $categoryName = NULL;
    private $categoryId = NULL;
    private $defaultPrice = 0.0;

    public function __construct($categoryID = NULL)
    {
        if ($categoryID != NULL) {
            $result = queryMysql("SELECT * FROM `category` WHERE cat_id='$categoryID'");
            $result->data_seek(0);
            $catDetails = $result->fetch_array(MYSQLI_ASSOC);
            $this->categoryId = $catDetails["cat_id"];
            $this->categoryName = $catDetails["cat_name"];
            $this->defaultPrice = $catDetails["default_price"];
        }
    }

    /**
     * @param $categoryName
     * @param $defaultPrice
     * @return int category id of created product
     */
    public function newCat($categoryName, $defaultPrice)
    {
        $this->categoryName = $categoryName;
        $this->defaultPrice = $defaultPrice;
        $insert = queryMysql("INSERT INTO category(cat_name,default_price) VALUES ('$categoryName', '$defaultPrice')");
        $result= queryMysql("SELECT cat_id FROM category WHERE cat_name = '$categoryName'");
        $result->data_seek(0);
        $this->categoryId = $result->fetch_array()[0];
        journal(EVENT_CATEGORY_CREATE,NULL,NULL,"Category Created: $categoryName");
        return $this->categoryId;
    }
    // getters and setters
    /**
     * @return float
     */
    public function getDefaultPrice()
    {
        return $this->defaultPrice;
    }

    /**
     * @param float $defaultPrice
     */
    public function setDefaultPrice($defaultPrice)
    {
        $this->defaultPrice = $defaultPrice;
        $this->dbwrite();

    }

    /**
     * @return null
     */
    public function getCategoryId()
    {
        return $this->categoryId;
    }

    /**
     * @return null
     */
    public function getCategoryName()
    {
        return $this->categoryName;
    }

    /**
     * @param null $categoryName
     */
    public function setCategoryName($categoryName)
    {
        $this->categoryName = $categoryName;
        $this->dbwrite();
    }

    /**
     *
     */
    public function dbwrite()
    {
        queryMysql("UPDATE `category` SET `cat_name`='$this->categoryName', `default_price`='$this->defaultPrice' WHERE `cat_id`='$this->categoryId' ");
    }

    public function deleteCategory()
    {
        queryMysql("DELETE FROM category WHERE `cat_id`='$this->categoryId'");
    }
}