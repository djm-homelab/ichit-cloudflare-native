<?php
$file=$cleanGET['f'];
$fullFilename= $saveDir . $file;
if(file_exists("$fullFilename"))
{
     $execString = "lp " . $fullFilename;
    exec($execString, $return);
}
Echo "iChit is now printing your document: <br> $fullFilename";

