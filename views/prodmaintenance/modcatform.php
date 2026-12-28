<!--
/**
 * Created by PhpStorm.
 * User: danny
 * Date: 1/2/2017
 * Time: 9:07 AM
 */ -->
<form  action ="index.php?p=modcatprod&s=3" method="POST">
    <H2>Modify Category</H2>
    <input type="hidden" name="cat_id" value="<?= $cat->getCategoryId()?> " >
    <p>
        New Name :
        <input type="text" required name="cat_name" value = "<?=  $cat->getCategoryName()?>" >
    </p>
    <p>
        New Default Price:
        <input type="number" required min='0' value = '<?= $cat->getDefaultPrice()?>' step = '0.01' name="default_price" >
    </p>
    <input type="submit" class='submit' value="Modify Category">
    <input type="button" class='submit' value="Delete Category" onclick="window.location.href='index.php?p=modcatprod&s=4&cat=<?=$cat->getCategoryId()?>'">
</form>