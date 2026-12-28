<!--/**
 * Created by PhpStorm.
 * User: danny
 * Date: 1/1/2017
 * Time: 7:59 PM
 */ -->

    <H2> Modify Product </H2>
    <form  action ="index.php?p=modprod&s=3" method="POST">
    <p>Category:
        <select name="cat_id">
    <?php listCat($product->category);?>

    </select>
    </p>
    <p>
        Product Name:
        <input type="text" name="prod_name" value="<?= $product->name?>">
    </p>
        <p>
        Price:
        <input type="number" name="price" step='0.01' value="<?= $product->price ?>">
    </p>

    <p>
        Stocktaken:
        <input type="checkbox" name="stocktaken" value="<?= $product->stocktaken?>" <?php echo $product->stocktaken ? "checked" : "" ;?> >
    </p>
        <p>
        Active:
        <input type="checkbox" name="active" value="<?= $product->active?>" <?php echo $product->active ? "checked" : ""; ?> >
    </p>
    <input type="hidden" name="prod_id" value="<?= $product->prod_id?>">
    <input type="submit" class='submit' value="Modify Product">
</form>
