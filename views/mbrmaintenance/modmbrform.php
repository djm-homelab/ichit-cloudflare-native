<form id="modifyMember" action ="index.php?p=modmbr&m=<?=$member->m_id?>" method="POST">
    <p>Rank:
        <select name="rank_id">
            <?php listRank($member->rank_id); ?>  
        </select>
    </p>
    <p>
        Last Name:
        <input type="text" name="last_name" value="<?=$member->last_name?>">
    </p>
    <p>
        First Name:
        <input type="text" name="first_name" value="<?=$member->first_name?>">
    </p>
    <p>
        ARA:
        <input type="checkbox" name="ara" <?=$araChecked?>>
    </p>
    <p>
        Active:
        <input type="checkbox" name="active" <?=$activeChecked?>>
    </p>
    <input type="submit" class='submit' value="Update Member">
</form>
<p>
    <p>
    <input type = 'submit' class="submit" value = 'Delete Member' onclick='window.location.assign("index.php?p=delmbr&m=<?=$member->m_id?>")'>
    </p>
</p>