DROP DATABASE IF EXISTS ichit;

CREATE DATABASE IF NOT EXISTS ichit;
USE ichit;
DROP TABLE IF EXISTS member, rank, item, category, purchase, restock;

CREATE TABLE IF NOT EXISTS rank (
	rank_id 		INT(3) PRIMARY KEY AUTO_INCREMENT,
	rank_abbrev 	VARCHAR(5) NOT NULL,
	rank_full 		VARCHAR(32) NOT NULL
	);

DROP TABLE IF EXISTS member;

CREATE TABLE IF NOT EXISTS members (
	m_id 		INT(3) PRIMARY KEY AUTO_INCREMENT,
  last_name 	VARCHAR(32) NOT NULL,
  first_name 	VARCHAR(32) NOT NULL,
  rank_id	INT(3),
  ara		BOOLEAN NOT NULL DEFAULT TRUE,
  active 	BOOLEAN NOT NULL DEFAULT TRUE,
  balance DECIMAL(5,2),
  CONSTRAINT UNIQUE (last_name,first_name),
  FOREIGN KEY
    (rank_id) REFERENCES rank(rank_id) ON DELETE CASCADE
	);

DROP TABLE IF EXISTS category;

CREATE TABLE IF NOT EXISTS category (
	cat_id	 		INT(3) PRIMARY KEY AUTO_INCREMENT,
	cat_name		VARCHAR(32) NOT NULL,
	default_price 	DECIMAL(5,2) NOT NULL
	);
    
DROP TABLE IF EXISTS item;
	
CREATE TABLE IF NOT EXISTS item (
		prod_id 	INTEGER(3) PRIMARY KEY AUTO_INCREMENT,
		name 		VARCHAR(32) UNIQUE NOT NULL,
		category 	INT(3) NOT NULL,
		active 		BOOLEAN NOT NULL,
		price 		DECIMAL (5,2) NOT NULL,
		stock 		INTEGER NOT NULL DEFAULT 0,
    stocktaken BOOLEAN NOT NULL DEFAULT TRUE,
		CONSTRAINT FOREIGN KEY 
			(category) references category(cat_id) ON DELETE CASCADE
	);
    
DROP TABLE IF EXISTS purchase;

	
CREATE TABLE IF NOT EXISTS purchase (
		prod_id 	INT(3)  NOT NULL,
		m_id 		INT(3) NOT NULL,
		dtg 		DATETIME,
		PRIMARY KEY (prod_id, m_id, dtg),
		CONSTRAINT FOREIGN KEY 
			(prod_id) references item(prod_id)
			ON DELETE CASCADE,
		CONSTRAINT FOREIGN KEY
			(m_id) REFERENCES members(m_id)
			ON DELETE CASCADE
		);

DROP TABLE  IF EXISTS payment;

CREATE TABLE IF NOT EXISTS payment (
	m_id 			INT(3),
	dtg 			TIMESTAMP,
	amount			DECIMAL(5,2) NOT NULL,
	method			INT(3),
	PRIMARY KEY (m_id,dtg),
	CONSTRAINT FOREIGN KEY
		(m_id) REFERENCES members(m_id)
		ON DELETE CASCADE
	);
	
DROP TABLE IF EXISTS restock;

CREATE TABLE IF NOT EXISTS restock (
	prod_id 	INT(3) NOT NULL,
	price 		DECIMAL(5,2) NOT NULL,
	qty			INT(3) NOT NULL,
	dtg			timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	PRIMARY KEY (prod_id,dtg),
	CONSTRAINT FOREIGN KEY	
		(prod_id) references item(prod_id)
		ON DELETE CASCADE
		);
		
DROP TABLE IF EXISTS settings;

CREATE TABLE IF NOT EXISTS `settings` (
  `title` varchar(32) NOT NULL,
  `value` int(11) NOT NULL,
  UNIQUE KEY `title` (`title`)
);

INSERT INTO rank
(rank_abbrev, rank_full) VALUES
	("OTH", "Other"),
	("MUSN","Musician"),
	("LCPL", "Lance-Corporal"),
	("CPL", "Corporal"),
	("SGT", "Sergeant"),
	("WO2", "Warrant Officer Class 2"),
	("WO1", "Warrant Officer Class 1"),
	("LT", "Lieutenant"),
	("CAPT", "Captain"),
	("MAJ", "Major"),
	("LTCOL", "Lieutenant Colonel"),
	("COL", "Colonel"),
	("BRIG", "Brigadier");

INSERT INTO `settings` (`title`, `value`) VALUES
('member_green', 0),
('member_notice', 50),
('member_warning', 100),
('shout', 0),
('stock_green', 50),
('stock_notice', 13),
('stock_warning', 3);


DROP TABLE IF EXISTS `event_types`;
CREATE TABLE IF NOT EXISTS `event_types` (
    `event_type` int(11) NOT NULL,
    `event_description` varchar(64) NOT NULL,
    UNIQUE KEY `event_type` (`event_type`)
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

--
-- Truncate table before insert `event_types`
--

TRUNCATE TABLE `event_types`;
--
-- Dumping data for table `event_types`
--

INSERT INTO `event_types` (`event_type`, `event_description`) VALUES
    (100, 'Create Member'),
    (101, 'Modify Member'),
    (102, 'Delete Member'),
    (200, 'Create product'),
    (201, 'Modify product'),
    (202, 'Delete product'),
    (300, 'Create category'),
    (301, 'Modify category'),
    (302, 'Delete category'),
    (400, 'Change stock - Member purchase'),
    (401, 'Write off stock'),
    (402, 'Add Stock - routine restocking'),
    (403, 'Adjust stock up after count'),
    (404, 'Adjust stock down after count'),
    (500, 'Record member payment'),
    (501, 'Record cash sale'),
    (502, 'Record sale from shout'),
    (600, 'Add Fortnightly Subs'),
    (601, 'Add other amount to bill'),
    (602, 'Money Over the Bar'),
    (700, 'Generate Bills'),
    (701, 'Member Balance Snapshot');

-- --------------------------------------------------------

--
-- Table structure for table `journal`
--

DROP TABLE IF EXISTS `journal`;
CREATE TABLE IF NOT EXISTS `journal` (
    `timestamp` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `event_type` int(11) NOT NULL,
    `member_id` int(11) DEFAULT NULL,
    `product_id` int(11) DEFAULT NULL,
    `comment` varchar(128) DEFAULT NULL,
    PRIMARY KEY (`timestamp`)
) ENGINE=InnoDB DEFAULT CHARSET=latin1 AUTO_INCREMENT=1 ;
		
	

