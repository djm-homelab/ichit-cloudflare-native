
<html>
<head>
    <LINK rel="SHORTCUT ICON" href="../img/aabc.ico">
    <link rel="shortcut icon" href="../img/aabc57.ico">
    <link rel="apple-touch-icon" href="../img/aabc57.ico">
    <link rel="apple-touch-icon" sizes="72x72" href="../img/aabc72.ico">
    <link rel="apple-touch-icon" sizes="114x114" href="../img/aabc114.ico">
    <link rel="apple-touch-icon" sizes="144x144" href="../img/aabc144.ico">
    <link rel="stylesheet" href="../includes/style.css">
    <meta name="viewport" content="user-scalable=no">
    <title> iChit 1.0 </title>
</head>

<body>
    <div class='header'>
        <h2 style="align-content: center; vertical-align: middle; top: 20%; position:relative"> iChit 2.0</h2>
        <?php
        if(isset($backPage)) {
            $onclick =  "'window.location.href=\"$backPage\"'";
            echo "<a href='$backPage'> <img src='../img/back.png' class='back'> </a> ";
            $onclickhome="'window.location.href=\"index.php\"'";
            echo "<a href='index.php'> <img src='../img/home.png' class='home'> </a>";
        }
        ?>

        <!-- <img src='../img/aabc.png' style='position:absolute; left:0px; top:0px; height: 100%; width:auto; '> </img> -->
        <!--<img src='../img/munchie.gif' style=' display: block; margin-left: auto; margin-right: auto; height: 100%; width: auto;'></img> -->
        <!-- <img src='../img/rmc.gif' style='position:absolute; right:0px; top:0px; height: 100%; width:auto; '> </img>-->
    </div>
