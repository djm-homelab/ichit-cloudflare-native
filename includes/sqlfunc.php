<?php
/**
 * Created by PhpStorm.
 * User: dmall
 * Date: 12/25/2016
 * Time: 8:54 AM
 */
//database login details
$db_hostname = 'localhost';
$db_database = 'ichit';
$db_username = 'ichit';
$db_password = 'minstrelboy';
$appname = "iChit 1.0";

CONST debugMode = false;

$connection = new mysqli($db_hostname, $db_username, $db_password, $db_database);
if ($connection->connect_error) die($connection->connect_error);


//queryMysql - takes $query string as parameter and returns msqli results object
function queryMysql($query)
{
    global $connection;
    $result = $connection->query($query);

    if (!$result) {
        if(debugMode) {
            echo $query;
            die($connection->error);
        }
        else echo "Database Error. Please try again in a moment. ($connection->error)";
            die;
    }
    return $result;
}

//builds and executes a Set/Execute Mysql query based on a string representing the query
// and an associative array representing keys and values.
function prepExecMysql($preparestring, $values){
    $setQuery = "SET ";
    $executeQuery= "EXECUTE statement using ";
    foreach ($values as $key=>$value)
    {
        if(!$value=="") $setQuery .= "@$key ='$value',";
        else $setQuery .= "@$key ='NULL',";
        $executeQuery .= "@$key, ";
    }
    $setQuery = rtrim($setQuery, " , ");
    $executeQuery = rtrim($executeQuery, " , ");
    queryMysql($preparestring);
    queryMysql($setQuery);
    queryMysql($executeQuery);
    $deallocateQuery = "DEALLOCATE PREPARE statement";
    queryMysql($deallocateQuery);
}

//cleans strings to prevent XSS and SQL code injection
//(not that it's really necessary in this environment)
function sanitise($str)
{
    global $connection;
    $str = strip_tags(htmlentities(stripslashes($str)));
    return $connection->real_escape_string($str);
}

//steps through an array and sanitises each element using sanitise()
function sanitiseArray(array $array)
{
    $returnArray=array();
    foreach ($array as $key=>$value){
        $value = sanitise($value);
        $returnArray[$key] = $value;
    }
    return $returnArray;
}
