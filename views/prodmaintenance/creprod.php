<?php

  $backPage = "index.php?p=maintprod";
if ($cleanPOST) {
    $product = new product();
if (!$cleanPOST['name']=="") {
        foreach ($cleanPOST as $key=>$value){
                $product->$key=$value;
    }
    if($product->price == 0) $product->price = (new category($product->category))->default_price;
    $product->create();
}
else {
    showMessage ("Input missing.<br> Please try again.");
    }
}
?>
<script type="text/javascript" language="JavaScript">
    function updatePrice() {
        var p = document.getElementById('price');
        var e = document.getElementById('catOptionList');
        var price = e.options[e.selectedIndex].getAttribute('data-price');
        p.setAttribute('value',price);
    };

    function loader(){
        var s = document.getElementById("catOptionList");
        s.selectedIndex= "0";
        updatePrice();
    };


</script>

<form  action ="index.php?p=creprod" method="POST">
    <p>Category:
        <select name="category" id='catOptionList' onchange="updatePrice()"  >
            <?php listCat("",TRUE); ?>
        </select>
    </p>
    <p>
        Product Name:
        <input type="text" name="name">
    </p>
    <p>
        Price:
        <input id ='price' type="number" step = "0.01" name="price" value="0" onload ="updatePrice()">

    </p>
    <p>
        Active:
        <input type="checkbox" name="active" value="1">
    </p>
    <p>
        Stocktaken: 
        <input type="checkbox" name="stocktaken" value="1">
    </p>
    <input type="submit" class='submit' value="Create Product">
</form>
<script type="text/javascript">
    window.onload = loader();
</script>